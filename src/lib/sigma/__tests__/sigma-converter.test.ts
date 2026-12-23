import { afterEach, describe, expect, it, vi } from "vitest";

import { SigmaConverter } from "../sigma-converter";
import type { WorkerMessage, WorkerStatus } from "../types";

const request = {
  targets: ["splunk", "esql"],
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
  return { converter, worker, progress, failure, ready, Worker };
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
    expect(queries.get("esql")?.query).toBe("esql query");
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

  it("routes each Microsoft preset to its own Kusto pipeline in Compare", async () => {
    const { converter, ready, Worker } = start();
    ready();
    const targets = ["microsoft_defender", "microsoft_sentinel", "kusto"];
    const pending = converter.convertTargets({ ...request, targets });
    await vi.waitFor(() => expect(Worker).toHaveBeenCalledTimes(2));
    const legacy = Worker.mock.instances[1];
    legacy.postMessage.mockImplementation((message, [reply]) => {
      if (message.type === "convert") {
        expect(message.payload.target).toBe("kusto");
        reply.postMessage(
          { success: true, query: message.payload.pipelineNames?.[0] },
          []
        );
      }
      reply.close();
    });
    legacy.onmessage({ data: { type: "ready", pipelines: [] } });
    const results = await pending;
    expect(targets.map((id) => results.get(id)?.query)).toEqual([
      "microsoft_xdr",
      "sentinel_asim",
      "sysmon",
    ]);
    converter.destroy();
  });

  it("loads the second runtime only for targets that require it, then reuses it", async () => {
    const { converter, worker, ready, Worker } = start();
    ready();
    expect(Worker).toHaveBeenCalledExactlyOnceWith(expect.any(URL), {
      type: "module",
      name: "v2",
    });
    worker.postMessage.mockImplementation((_, [reply]) => {
      reply.postMessage({ success: true, query: "v2" }, []);
      reply.close();
    });
    const mixed = { ...request, targets: ["splunk", "kusto"] };
    const pending = converter.convertTargets(mixed);
    await vi.waitFor(() => expect(Worker).toHaveBeenCalledTimes(2));
    expect(Worker).toHaveBeenLastCalledWith(expect.any(URL), {
      type: "module",
      name: "v1",
    });
    const legacy = Worker.mock.instances[1];
    legacy.postMessage.mockImplementation((_, [reply]) => {
      reply.postMessage({ success: true, query: "v1" }, []);
      reply.close();
    });
    legacy.onmessage({ data: { type: "ready", pipelines: [] } });
    expect((await pending).get("kusto")?.query).toBe("v1");
    expect((await converter.convertTargets(mixed)).get("splunk")?.query).toBe(
      "v2"
    );
    expect(Worker).toHaveBeenCalledTimes(2);
    converter.destroy();
    expect(legacy.terminate).toHaveBeenCalledOnce();
    expect(worker.terminate).toHaveBeenCalledOnce();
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
