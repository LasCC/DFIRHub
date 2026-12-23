import pyodide from "pyodide/package.json" with { type: "json" };

export const PYSIGMA_VERSIONS = { v1: "1.5.1", v2: "2.5.0" } as const;
export type SigmaRuntime = keyof typeof PYSIGMA_VERSIONS;
export const PYODIDE_VERSION = pyodide.version;
export const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

export const SIGMA_PACKAGES_DIRECTORY = "sigma-packages";
export const SIGMA_PACKAGES_PATH = `/${SIGMA_PACKAGES_DIRECTORY}/`;
export const sigmaLockFile = (runtime: SigmaRuntime) =>
  `pyodide-${runtime}-lock.json`;
export const PYTHON_STDLIB_PATH = `${SIGMA_PACKAGES_PATH}python-${PYODIDE_VERSION}.zip`;

export const CORE_PACKAGES = [
  "pyyaml",
  "pysigma",
  "pysigma-pipeline-windows",
  "pysigma-pipeline-sysmon",
];
export const VALIDATOR_PACKAGE = "pysigma-validators-sigmahq";

const PACKAGE_NAME_SEPARATORS = /[-_.]+/gu;

export function toLockPackageName(packageName: string): string {
  return packageName.toLowerCase().replaceAll(PACKAGE_NAME_SEPARATORS, "-");
}
