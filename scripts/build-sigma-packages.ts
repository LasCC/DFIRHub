import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadPyodide } from "pyodide";
import type { Lockfile, LockfilePackage } from "pyodide";

import { backends } from "../src/lib/sigma/backends";
import {
  CORE_PACKAGES,
  PYODIDE_CDN_BASE,
  PYODIDE_VERSION,
  PYSIGMA_VERSION,
  SIGMA_PACKAGES_DIRECTORY,
  SIGMA_LOCK_FILE,
  VALIDATOR_PACKAGE,
  toLockPackageName,
} from "../src/lib/sigma/worker/pyodide-packages";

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

const PINNED_REQUIREMENTS = [
  "pyyaml>=6.0.3",
  `pySigma==${PYSIGMA_VERSION}`,
  "pyparsing>=3.2.5,<3.3",
  // Newer releases of these need pySigma 2.x. Many backends (CrowdStrike,
  // Kusto, SentinelOne, Cortex XDR, ...) still need 1.x, so hold them on the
  // last 1.x-compatible release. micropip does not backtrack to find these.
  "pySigma-pipeline-windows==2.0.1",
  "pySigma-pipeline-sysmon==2.0.0",
  "pySigma-validators-sigmahq==0.21.0",
  "pySigma-backend-elasticsearch==2.1.0",
  "pySigma-backend-opensearch==2.0.3",
  "pySigma-backend-splunk==2.1.0",
];

const TYPING_ONLY_PACKAGE = /^types-|-stubs$/u;
const REMOTE_FILE = /^https?:\/\//u;

const ignoreOutput = () => null;

async function installPackages(): Promise<{
  lockfile: Lockfile;
  unavailable: string[];
}> {
  const pyodide = await loadPyodide({
    packageCacheDir: PACKAGE_CACHE_DIR,
    stdout: ignoreOutput,
  });
  await pyodide.loadPackage("micropip", { messageCallback: ignoreOutput });
  const micropip = pyodide.pyimport("micropip") as Micropip;

  await micropip.install(PINNED_REQUIREMENTS);

  const unavailable: string[] = [];
  const packages = new Set(backends.map((backend) => backend.package));
  // micropip installs must not overlap
  await [...packages].reduce(async (previous, packageName) => {
    await previous;
    try {
      await micropip.install(packageName);
    } catch {
      unavailable.push(packageName);
    }
  }, Promise.resolve());

  return { lockfile: JSON.parse(micropip.freeze()) as Lockfile, unavailable };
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

async function main(): Promise<void> {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await mkdir(PACKAGE_CACHE_DIR, { recursive: true });
  const { lockfile, unavailable } = await installPackages();

  const unavailableNames = new Set(unavailable.map(toLockPackageName));
  const backendRoots = backends
    .map((backend) => toLockPackageName(backend.package))
    .filter((name) => !unavailableNames.has(name));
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
  await removeUnusedWheels(servedFiles);
  await writeFile(
    path.join(OUTPUT_DIR, SIGMA_LOCK_FILE),
    `${JSON.stringify({ info: lockfile.info, packages }, null, 2)}\n`
  );

  console.log(
    `Locked ${required.size} packages, ${servedFiles.size} wheels served from ${OUTPUT_DIR}`
  );
  if (unavailable.length > 0) {
    console.log(
      `Not compatible with pySigma ${PYSIGMA_VERSION}: ${unavailable.join(", ")}`
    );
  }
}

await main();
