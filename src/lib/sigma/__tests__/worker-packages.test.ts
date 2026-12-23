import { afterEach, describe, expect, it, vi } from "vitest";

import type { WorkerMessage } from "../types";
import { VALIDATOR_PACKAGE } from "../worker/pyodide-packages";

const loadPyodide = vi.fn();

vi.mock("pyodide/pyodide.mjs", () => ({ loadPyodide }));
vi.mock("../worker/pyodide-packages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../worker/pyodide-packages")>()),
  PYODIDE_CDN_BASE: "pyodide/",
}));

async function startWorker(runtime = "v2") {
  vi.stubGlobal("self", {
    name: runtime,
    location: { origin: "https://example.test" },
    postMessage: vi.fn(),
  });
  const packages = {
    "pysigma-backend-splunk": {
      name: "pysigma-backend-splunk",
      depends: ["pysigma"],
    },
    [VALIDATOR_PACKAGE]: {
      name: "pySigma-validators-sigmahq",
      depends: ["pysigma"],
    },
    pysigma: { name: "pySigma", depends: [] },
  };
  const loadedPackages: Record<string, string> = {};
  const loadPackage = vi.fn(async (keys: (keyof typeof packages)[]) => {
    for (const key of keys) {
      loadedPackages[packages[key].name] = "default channel";
    }
    return [];
  });
  const globals = {
    convert_json: vi.fn(() =>
      JSON.stringify({ success: true, query: "query" })
    ),
    validate_json: vi.fn(() => JSON.stringify({ success: true, checks: [] })),
    load_validator_data_json: vi.fn(),
    refresh_plugins: vi.fn(),
    pipelines_json: () => JSON.stringify(["sysmon"]),
  };
  loadPyodide.mockResolvedValue({
    lockfile: { packages },
    loadedPackages,
    loadPackage,
    globals: { get: (name: keyof typeof globals) => globals[name] },
    runPython: vi.fn(),
  });
  await import("../worker/webWorker");
  function send(data: WorkerMessage) {
    const { port1, port2 } = new MessageChannel();
    const { promise, resolve } = Promise.withResolvers<unknown>();
    port1.onmessage = (event) => {
      port1.close();
      resolve(event.data);
    };
    self.onmessage?.(new MessageEvent("message", { data, ports: [port2] }));
    return promise;
  }
  return { send, loadPackage, loadedPackages, globals };
}

describe("worker package installation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("reports unavailable checks and retries validator data on the next check", async () => {
    const fetchData = vi.fn(async () => new Response("{}"));
    fetchData.mockResolvedValueOnce(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetchData);
    const { send, globals } = await startWorker();
    const check = () =>
      send({ type: "validate", payload: { ruleYaml: "title: Test" } });

    await expect(check()).resolves.toMatchObject({
      success: false,
      error: expect.stringContaining("503"),
    });
    expect(globals.validate_json).not.toHaveBeenCalled();
    expect(globals.load_validator_data_json).not.toHaveBeenCalled();
    await expect(check()).resolves.toEqual({ success: true, checks: [] });
    fetchData.mockClear();
    await check();
    expect(globals.load_validator_data_json).toHaveBeenCalledOnce();
    expect(fetchData).not.toHaveBeenCalled();
  });

  it("shares failed downloads and retries a missing backend before conversion", async () => {
    const { send, loadPackage, globals } = await startWorker();
    loadPackage.mockResolvedValueOnce([]);
    const convert = () =>
      send({
        type: "convert",
        payload: {
          target: "splunk",
          packageName: "pySigma-backend-splunk",
          ruleYaml: "title: Test",
        },
      });

    const failed = { success: false, errorType: "BackendLoadError" };
    await expect(Promise.all([convert(), convert()])).resolves.toMatchObject([
      failed,
      failed,
    ]);
    expect(loadPackage).toHaveBeenCalledOnce();
    expect(globals.convert_json).not.toHaveBeenCalled();
    await expect(convert()).resolves.toMatchObject({ success: true });
    await convert();
    expect(loadPackage).toHaveBeenCalledTimes(2);
    expect(globals.refresh_plugins).toHaveBeenCalledOnce();
  });

  it("does not run partial checks after a missing validator dependency", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}"));
    const { send, loadPackage, loadedPackages, globals } = await startWorker();
    loadedPackages["pySigma-validators-sigmahq"] = "default channel";
    loadPackage.mockResolvedValueOnce([]);
    const check = () =>
      send({ type: "validate", payload: { ruleYaml: "title: Test" } });

    await expect(check()).resolves.toMatchObject({ success: false });
    expect(globals.validate_json).not.toHaveBeenCalled();
    await expect(check()).resolves.toMatchObject({ success: true });
    expect(loadedPackages.pySigma).toBeDefined();
  });

  it.each(["v1", "v2"])(
    "loads the matching %s package lock for a named worker",
    async (name) => {
      await startWorker(name);
      await vi.waitFor(() =>
        expect(self.postMessage).toHaveBeenCalledWith(
          expect.objectContaining({ type: "ready" }),
          {}
        )
      );
      expect(loadPyodide).toHaveBeenLastCalledWith(
        expect.objectContaining({
          lockFileURL: `https://example.test/sigma-packages/pyodide-${name}-lock.json`,
        })
      );
    }
  );
});
