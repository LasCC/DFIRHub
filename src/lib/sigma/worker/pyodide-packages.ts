import pyodide from "pyodide/package.json" with { type: "json" };

export const PYSIGMA_VERSION = "1.3.3";
export const PYODIDE_VERSION = pyodide.version;
export const PYODIDE_CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

export const SIGMA_PACKAGES_DIRECTORY = "sigma-packages";
export const SIGMA_PACKAGES_PATH = `/${SIGMA_PACKAGES_DIRECTORY}/`;
export const SIGMA_LOCK_FILE = "pyodide-lock.json";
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
