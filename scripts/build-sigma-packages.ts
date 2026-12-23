import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadPyodide } from "pyodide";
import type { Lockfile, LockfilePackage } from "pyodide";

import { backends } from "../src/lib/sigma/backends";
import {
  CORE_PACKAGES,
  PYODIDE_CDN_BASE,
  PYODIDE_VERSION,
  PYSIGMA_VERSIONS,
  SIGMA_PACKAGES_DIRECTORY,
  sigmaLockFile,
  VALIDATOR_PACKAGE,
  toLockPackageName,
} from "../src/lib/sigma/worker/pyodide-packages";
import type { SigmaRuntime } from "../src/lib/sigma/worker/pyodide-packages";

interface Micropip {
  install: (requirements: string | string[]) => Promise<void>;
  freeze: () => string;
}

const ROOT = path.join(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(ROOT, "public", SIGMA_PACKAGES_DIRECTORY);
const PYODIDE_DIR = path.join(
  ROOT,
  "node_modules",
  ".cache",
  `pyodide-${PYODIDE_VERSION}`
);
const PACKAGE_CACHE_DIR = path.join(PYODIDE_DIR, "packages");

// The WebAssembly builds are pinned in public/sigma-packages. See its README.
const NATIVE_WHEELS = [
  "pyyaml-6.0.5-cp314-cp314-pyemscripten_2026_0_wasm32.whl",
  "jq-1.13.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl",
  "google_re2-1.1.20261208-cp314-cp314-pyemscripten_2026_0_wasm32.whl",
];
const REQUIREMENTS = {
  v2: [
    "pySigma-pipeline-windows==3.1.0",
    "pySigma-pipeline-sysmon==3.1.0",
    "pySigma-validators-sigmahq==0.30.0",
    "pySigma-backend-elasticsearch==2.3.0",
    "pySigma-backend-opensearch==2.2.0",
    "pySigma-backend-splunk==3.3.0",
    "pySigma-backend-crowdstrike==4.0.0",
    "pySigma-backend-datadog==0.4.0",
    "pySigma-backend-insightidr==0.3.0",
  ],
  v1: [
    "pySigma-pipeline-windows==2.0.1",
    "pySigma-pipeline-sysmon==2.0.0",
    "pySigma-validators-sigmahq==0.21.0",
    "pySigma-backend-kusto==1.0.1",
    "pySigma-backend-secops==1.0.0",
    "pySigma-backend-cortexxdr==0.1.6",
    "pySigma-backend-sentinelone-pq==0.1.6",
    "pySigma-backend-carbonblack==0.1.14",
    "pySigma-backend-sumologic==0.2.5",
  ],
};

const TYPING_ONLY_PACKAGE = /^types-|-stubs$/u;
const REMOTE_FILE = /^https?:\/\//u;

const ignoreOutput = () => null;

async function installPackages(runtime: SigmaRuntime): Promise<Lockfile> {
  const pyodide = await loadPyodide({
    packageCacheDir: PACKAGE_CACHE_DIR,
    stdout: ignoreOutput,
  });
  await pyodide.loadPackage("micropip", { messageCallback: ignoreOutput });
  const micropip = pyodide.pyimport("micropip") as Micropip;

  const native = NATIVE_WHEELS.filter(
    (name) => runtime === "v2" || !name.startsWith("google_re2")
  );
  await Promise.all(
    native.map(async (name) => {
      pyodide.FS.writeFile(
        `/tmp/${name}`,
        await readFile(path.join(OUTPUT_DIR, name))
      );
    })
  );
  await micropip.install([
    ...native.map((name) => `emfs:/tmp/${name}`),
    `pySigma==${PYSIGMA_VERSIONS[runtime]}`,
    "pyparsing==3.2.5",
    "requests==2.34.2",
    ...REQUIREMENTS[runtime],
  ]);
  return JSON.parse(micropip.freeze());
}

function runtimeDependencies(entry: LockfilePackage) {
  return entry.depends.filter(
    (dependency) => !TYPING_ONLY_PACKAGE.test(dependency)
  );
}

function collectRequiredPackages(
  lockfile: Lockfile,
  roots: string[]
): Set<string> {
  const required = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    const name = pending.pop() as string;
    const entry = lockfile.packages[name];
    if (!entry || required.has(name)) {
      continue;
    }
    required.add(name);
    pending.push(...runtimeDependencies(entry));
  }
  return required;
}

async function downloadWheel(url: string, fileName: string): Promise<void> {
  const target = path.join(OUTPUT_DIR, fileName);
  if (existsSync(target)) {
    return;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }
  await writeFile(target, new Uint8Array(await response.arrayBuffer()));
}

async function toServedEntry(entry: LockfilePackage): Promise<LockfilePackage> {
  const fileName = path.basename(entry.file_name);
  const depends = runtimeDependencies(entry);
  if (entry.file_name.startsWith("emfs:")) {
    return { ...entry, depends, file_name: fileName };
  }
  if (REMOTE_FILE.test(entry.file_name)) {
    await downloadWheel(entry.file_name, fileName);
    return { ...entry, depends, file_name: fileName };
  }
  return { ...entry, depends, file_name: `${PYODIDE_CDN_BASE}${fileName}` };
}

async function removeUnusedWheels(keptFiles: Set<string>): Promise<void> {
  const unusedWheels = (await readdir(OUTPUT_DIR)).filter(
    (fileName) => fileName.endsWith(".whl") && !keptFiles.has(fileName)
  );
  await Promise.all(
    unusedWheels.map((fileName) => rm(path.join(OUTPUT_DIR, fileName)))
  );
}

async function buildLock(runtime: SigmaRuntime) {
  const lockfile = await installPackages(runtime);
  const backendRoots = backends
    .filter((backend) => backend.runtime === runtime)
    .map((backend) => toLockPackageName(backend.package));
  for (const key of backendRoots) {
    if (!lockfile.packages[key]) {
      throw new Error(`Missing backend for ${runtime}: ${key}`);
    }
  }
  const required = collectRequiredPackages(lockfile, [
    ...CORE_PACKAGES,
    VALIDATOR_PACKAGE,
    ...backendRoots,
  ]);

  const sortedNames = [...required].toSorted();
  const servedEntries = await Promise.all(
    sortedNames.map((name) => toServedEntry(lockfile.packages[name]))
  );
  const packages = Object.fromEntries(
    sortedNames.map((name, index) => [name, servedEntries[index]])
  );

  const servedFiles = new Set(
    Object.values(packages)
      .map((entry) => entry.file_name)
      .filter((fileName) => !REMOTE_FILE.test(fileName))
  );

  await writeFile(
    path.join(OUTPUT_DIR, sigmaLockFile(runtime)),
    `${JSON.stringify({ info: lockfile.info, packages }, null, 2)}\n`
  );

  console.log(
    `pySigma ${PYSIGMA_VERSIONS[runtime]}: locked ${required.size} packages`
  );
  return servedFiles;
}

await mkdir(OUTPUT_DIR, { recursive: true });
await mkdir(PACKAGE_CACHE_DIR, { recursive: true });
const primary = await buildLock("v2");
const compatibility = await buildLock("v1");
await removeUnusedWheels(new Set([...primary, ...compatibility]));
