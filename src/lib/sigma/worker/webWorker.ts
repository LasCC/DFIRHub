import type * as Pyodide from "pyodide";

import {
  SIGMAHQ_VALIDATOR_DATA_MODULES,
  SIGMA_RULES_VALIDATORS_PATH,
} from "../paths";
import sigmaConverterPy from "../python/sigma_converter.py?raw";
import type {
  ConvertResult,
  WorkerStatus,
  ValidateResult,
  WorkerMessage,
} from "../types";
import {
  CORE_PACKAGES,
  PYODIDE_CDN_BASE,
  PYSIGMA_VERSIONS,
  PYTHON_STDLIB_PATH,
  sigmaLockFile,
  SIGMA_PACKAGES_PATH,
  VALIDATOR_PACKAGE,
  toLockPackageName,
} from "./pyodide-packages";

const runtime = self.name === "v1" ? "v1" : "v2";
const SIGMA_LOCK_URL = `${self.location.origin}${SIGMA_PACKAGES_PATH}${sigmaLockFile(runtime)}`;

const ignoreMessage = () => null;

function standardLibraryUrl() {
  // The bytecode archive saves compilation time at the cost of ~1 MB.
  // Use the smaller upstream library on constrained connections and in dev.
  const { connection } = navigator as Navigator & {
    connection?: { downlink?: number; saveData?: boolean };
  };
  if (
    import.meta.env.DEV ||
    connection?.saveData ||
    (connection?.downlink ?? 10) < 8
  ) {
    return `${PYODIDE_CDN_BASE}python_stdlib.zip`;
  }
  return new URL(PYTHON_STDLIB_PATH, self.location.origin).href;
}

function report(status: WorkerStatus) {
  self.postMessage(status, {});
}

async function initPyodide() {
  report({ type: "loading", stage: "Loading Python", progress: 0.1 });

  const { loadPyodide }: typeof Pyodide = await import(
    /* @vite-ignore */ `${PYODIDE_CDN_BASE}pyodide.mjs`
  );
  report({ type: "loading", stage: "Starting Python", progress: 0.4 });
  const pyodide = await loadPyodide({
    indexURL: PYODIDE_CDN_BASE,
    stdLibURL: standardLibraryUrl(),
    lockFileURL: SIGMA_LOCK_URL,
    packages: CORE_PACKAGES,
  });

  report({ type: "loading", stage: "Loading pySigma", progress: 0.8 });
  pyodide.runPython(sigmaConverterPy);

  const engine = {
    pyodide,
    convert: pyodide.globals.get("convert_json") as (params: string) => string,
    validate: pyodide.globals.get("validate_json") as (rule: string) => string,
    loadValidatorData: pyodide.globals.get("load_validator_data_json") as (
      data: string
    ) => void,
    refreshPlugins: pyodide.globals.get("refresh_plugins") as () => void,
  };
  const pipelines = pyodide.globals.get("pipelines_json") as () => string;
  report({ type: "ready", pipelines: JSON.parse(pipelines()) });
  return engine;
}

type Engine = Awaited<ReturnType<typeof initPyodide>>;

// One promise per package: a backend change can start two converts at once
// (picker plus auto-convert), and both must wait for the same install and
// plugin discovery. Else the second converts against the old backend list.
const packageInstalls = new Map<string, Promise<void>>();

async function fetchSigmahqValidatorData(): Promise<Record<string, string>> {
  const entries = await Promise.all(
    Object.entries(SIGMAHQ_VALIDATOR_DATA_MODULES).map(
      async ([moduleName, filename]) => {
        const response = await fetch(
          `${self.location.origin}${SIGMA_RULES_VALIDATORS_PATH}/${filename}`
        );
        if (!response.ok) {
          throw new Error(`Failed to load ${filename}: ${response.status}`);
        }
        return [moduleName, await response.text()] as const;
      }
    )
  );
  return Object.fromEntries(entries);
}

async function loadPackage(engine: Engine, packageName: string): Promise<void> {
  const { pyodide } = engine;
  const { packages } = pyodide.lockfile;
  const entry = packages[packageName];
  if (!entry) {
    throw new Error(
      `${packageName} does not work with pySigma ${PYSIGMA_VERSIONS[runtime]} in the browser`
    );
  }

  // Pyodide can resolve after a failed download. Request dependencies
  // explicitly so a retry also repairs a partially installed package.
  const required = [packageName, ...entry.depends];
  const [validatorData] = await Promise.all([
    packageName === VALIDATOR_PACKAGE ? fetchSigmahqValidatorData() : null,
    pyodide.loadPackage(required, { messageCallback: ignoreMessage }),
  ]);
  for (const key of required) {
    const { name } = packages[key];
    if (!Object.hasOwn(pyodide.loadedPackages, name)) {
      throw new Error(
        `Could not load ${name}. Check your connection and try again.`
      );
    }
  }
  if (validatorData) {
    engine.loadValidatorData(JSON.stringify(validatorData));
  } else {
    engine.refreshPlugins();
  }
}

function installPackage(engine: Engine, packageName: string): Promise<void> {
  const key = toLockPackageName(packageName);
  let install = packageInstalls.get(key);
  if (!install) {
    install = loadPackage(engine, key);
    packageInstalls.set(key, install);
    install.catch(() => packageInstalls.delete(key));
  }
  return install;
}

const initPromise = initPyodide();
initPromise.catch((error: unknown) => {
  report({
    type: "failed",
    error: error instanceof Error ? error.message : String(error),
  });
});

async function handle(
  msg: WorkerMessage
): Promise<ConvertResult | ValidateResult> {
  const engine = await initPromise;
  switch (msg.type) {
    case "convert": {
      try {
        await installPackage(engine, msg.payload.packageName);
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          errorType: "BackendLoadError",
        };
      }
      return JSON.parse(
        engine.convert(JSON.stringify(msg.payload))
      ) as ConvertResult;
    }
    case "validate": {
      try {
        await installPackage(engine, VALIDATOR_PACKAGE);
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return JSON.parse(
        engine.validate(msg.payload.ruleYaml)
      ) as ValidateResult;
    }
  }
}

self.onmessage = async ({
  data,
  ports: [reply],
}: MessageEvent<WorkerMessage>) => {
  try {
    reply.postMessage(await handle(data), []);
  } catch (error) {
    reply.postMessage(
      {
        success: false,
        errorType: "WorkerError",
        error: error instanceof Error ? error.message : String(error),
      },
      []
    );
  } finally {
    reply.close();
  }
};
