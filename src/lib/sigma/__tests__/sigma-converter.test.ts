import { afterEach, describe, expect, it, vi } from "vitest";

import { SigmaConverter } from "../sigma-converter";
import type { WorkerMessage, WorkerStatus } from "../types";

const request = {
  targets: ["splunk", "kusto"],
  correlations: null,
  params: { ruleYaml: "title: Test", pipelineNames: ["sysmon"] },
};

function start() {
  const Worker = vi.fn(
    class {
      terminate = vi.fn();
      postMessage =
        vi.fn<(message: WorkerMessage, ports: MessagePort[]) => void>();
      onmessage = vi.fn<(event: { data: WorkerStatus }) => void>();
      onerror = vi.fn<(event: { message: string }) => void>();
    }
  );
  vi.stubGlobal("Worker", Worker);
  const progress = vi.fn();
  const failure = vi.fn();
  const converter = new SigmaConverter(progress, failure);
  const worker = Worker.mock.instances[0];
  const ready = () =>
    worker.onmessage({ data: { type: "ready", pipelines: ["sysmon"] } });
  return { converter, worker, progress, failure, ready };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Sigma converter", () => {
  it("reports progress, waits for the pipelines and isolates concurrent replies", async () => {
    const { converter, worker, progress, ready } = start();
    worker.onmessage({
      data: { type: "loading", progress: 0.4, stage: "Python" },
    });
    expect(progress).toHaveBeenCalledWith(0.4, "Python");
    const results = converter.convertTargets(request);
    const validation = converter.validate("title: Test");
    expect(worker.postMessage).not.toHaveBeenCalled();
    worker.postMessage.mockImplementation((message, [reply]) => {
      if (message.type === "validate") {
        reply.postMessage({ success: true, checks: [] }, []);
      } else {
        reply.postMessage(
          { success: true, query: message.payload.target + " query" },
          []
        );
      }
      reply.close();
    });
    ready();
    await expect(converter.ready).resolves.toEqual(["sysmon"]);
    await expect(validation).resolves.toEqual([]);
    const queries = await results;
    expect(queries.get("splunk")?.query).toBe("splunk query");
    expect(queries.get("kusto")?.query).toBe("kusto query");
    expect(worker.postMessage).toHaveBeenCalledWith(
      {
        type: "convert",
        payload: {
          ...request.params,
          target: "splunk",
          packageName: "pySigma-backend-splunk",
        },
      },
      expect.any(Array)
    );
    converter.destroy();
  });

  it("does not start another backend once the request is superseded", async () => {
    const { converter, worker, ready } = start();
    const owner = new AbortController();
    worker.postMessage.mockImplementation((_, [reply]) => {
      owner.abort();
      reply.postMessage({ success: true, query: "first" }, []);
      reply.close();
    });
    ready();
    const results = await converter.convertTargets(request, owner.signal);
    expect([...results.keys()]).toEqual(["splunk"]);
    expect(worker.postMessage).toHaveBeenCalledOnce();
    converter.destroy();
  });

  it("rejects unknown targets without loading a package", async () => {
    const { converter, worker, ready } = start();
    ready();
    const results = await converter.convertTargets({
      ...request,
      targets: ["unknown"],
    });
    expect(results.get("unknown")).toMatchObject({
      success: false,
      error: "Unknown backend: unknown",
    });
    expect(worker.postMessage).not.toHaveBeenCalled();
    converter.destroy();
  });

  it("stops a stalled worker and lets a new instance start", async () => {
    vi.useFakeTimers();
    const { converter, worker } = start();
    vi.advanceTimersByTime(60_000);
    await expect(converter.ready).rejects.toThrow("Initialization timed out");
    expect(worker.terminate).toHaveBeenCalledOnce();
    const retry = start();
    retry.ready();
    await expect(retry.converter.ready).resolves.toEqual(["sysmon"]);
    retry.converter.destroy();
  });

  it("rejects an initialization failure immediately", async () => {
    const { converter, worker } = start();
    worker.onmessage({
      data: { type: "failed", error: "Package unavailable" },
    });
    await expect(converter.ready).rejects.toThrow("Package unavailable");
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it("settles in-flight work when the worker fails", async () => {
    const { converter, worker, ready, failure } = start();
    ready();
    await converter.ready;
    worker.postMessage.mockImplementation((_, [reply]) => {
      reply.close();
      worker.onerror({ message: "Worker crashed" });
    });
    const results = await converter.convertTargets(request);
    expect(results.get("splunk")).toMatchObject({
      success: false,
      error: "Worker crashed",
      errorType: "WorkerError",
    });
    expect(failure).toHaveBeenCalledOnce();
    await expect(converter.validate("title: Test")).resolves.toBeNull();
  });

  it("destroying one converter does not interrupt another", async () => {
    const first = start();
    const other = start();
    first.converter.destroy();
    other.ready();
    await expect(first.converter.ready).rejects.toThrow("Converter destroyed");
    await expect(other.converter.ready).resolves.toEqual(["sysmon"]);
    expect(other.worker.terminate).not.toHaveBeenCalled();
    other.converter.destroy();
  });
});
