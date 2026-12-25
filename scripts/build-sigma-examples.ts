import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadPyodide } from "pyodide";
import type { Lockfile } from "pyodide";

import { getBackend } from "../src/lib/sigma/backends";
import {
  EXAMPLE_CONVERSIONS,
  EXAMPLE_RULE,
  exampleKey,
} from "../src/lib/sigma/targetPages";
import type { ConvertResult } from "../src/lib/sigma/types";
import {
  CORE_PACKAGES,
  PYODIDE_VERSION,
  SIGMA_PACKAGES_DIRECTORY,
  sigmaLockFile,
  toLockPackageName,
} from "../src/lib/sigma/worker/pyodide-packages";
import type { SigmaRuntime } from "../src/lib/sigma/worker/pyodide-packages";

// Runs the example rule through the same pinned packages and Python module as
// the browser worker, so the landing pages show what the converter returns.
const ROOT = path.join(import.meta.dirname, "..");
const PACKAGES_DIR = path.join(ROOT, "public", SIGMA_PACKAGES_DIRECTORY);
const CACHE_DIR = path.join(
  ROOT,
  "node_modules",
  ".cache",
  `pyodide-${PYODIDE_VERSION}`,
  "examples"
);
const OUTPUT_FILE = path.join(ROOT, "src/lib/sigma/targetExamples.json");
const LOCAL_WHEEL = /^[^/]+\.whl$/u;

const ignoreOutput = () => null;

async function startEngine(runtime: SigmaRuntime) {
  const lock = JSON.parse(
    await readFile(path.join(PACKAGES_DIR, sigmaLockFile(runtime)), "utf-8")
  ) as Lockfile;
  for (const entry of Object.values(lock.packages)) {
    // Outside the browser, Pyodide adds its CDN address to relative names.
    entry.file_name = LOCAL_WHEEL.test(entry.file_name)
      ? path.join(PACKAGES_DIR, entry.file_name)
      : path.basename(entry.file_name);
  }
  const pyodide = await loadPyodide({
    lockFileContents: lock,
    packageCacheDir: CACHE_DIR,
    stdout: ignoreOutput,
  });
  const targets = EXAMPLE_CONVERSIONS.map(({ backend }) => getBackend(backend));
  const packages = targets
    .filter((target) => target?.runtime === runtime)
    .map((target) => toLockPackageName(target?.package ?? ""));
  await pyodide.loadPackage([...CORE_PACKAGES, ...new Set(packages)], {
    messageCallback: ignoreOutput,
  });
  pyodide.runPython(
    await readFile(
      path.join(ROOT, "src/lib/sigma/python/sigma_converter.py"),
      "utf-8"
    )
  );
  return pyodide.globals.get("convert_json") as (params: string) => string;
}

await mkdir(CACHE_DIR, { recursive: true });
const engines = { v1: await startEngine("v1"), v2: await startEngine("v2") };

const examples: Record<string, string> = {};
for (const conversion of EXAMPLE_CONVERSIONS) {
  const backend = getBackend(conversion.backend);
  if (!backend) {
    throw new Error(`Unknown target: ${conversion.backend}`);
  }
  const pipeline = backend.preset?.pipeline ?? conversion.pipeline;
  const result = JSON.parse(
    engines[backend.runtime](
      JSON.stringify({
        pipelineNames: pipeline ? [pipeline] : undefined,
        ruleYaml: EXAMPLE_RULE,
        target: backend.preset?.target ?? backend.id,
      })
    )
  ) as ConvertResult;
  if (!result.success || !result.query) {
    throw new Error(`${exampleKey(conversion)}: ${result.error}`);
  }
  examples[exampleKey(conversion)] = result.query;
}

await writeFile(OUTPUT_FILE, `${JSON.stringify(examples, null, 2)}\n`);
console.log(`Converted ${Object.keys(examples).length} examples`);
