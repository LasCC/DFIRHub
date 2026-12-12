import PromiseWorker from "promise-worker";

import type {
  ConvertParams,
  ConvertResult,
  PipelineInfo,
  StatusUpdate,
  ValidateResult,
  WorkerMessage,
  WorkerStatus,
} from "../types";

type StatusListener = (status: WorkerStatus) => void;

function createClient() {
  if (typeof Worker === "undefined") {
    throw new TypeError("Web Workers are not supported in this environment");
  }

  const worker = new Worker(new URL("webWorker.ts", import.meta.url), {
    type: "module",
  });
  const listeners = new Set<StatusListener>();
  worker.addEventListener("message", ({ data }: MessageEvent<StatusUpdate>) => {
    if (data?.type === "status_update") {
      for (const listener of listeners) {
        listener(data);
      }
    }
  });

  const transport = new PromiseWorker(worker);
  return { listeners, worker, request: transport.postMessage.bind(transport) };
}

let client: ReturnType<typeof createClient> | null = null;

export function addStatusListener(listener: StatusListener): () => void {
  client ??= createClient();
  const { listeners } = client;
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function request<T>(message: WorkerMessage): Promise<T> {
  if (!client) {
    throw new Error("Promise worker not initialized");
  }
  return client.request<T, WorkerMessage>(message);
}

export function convert(payload: ConvertParams) {
  return request<ConvertResult>({ type: "convert", payload });
}

export function validate(ruleYaml: string) {
  return request<ValidateResult>({ type: "validate", payload: { ruleYaml } });
}

export function getAvailablePipelines(backend?: string) {
  return request<PipelineInfo[]>({
    type: "get_pipelines",
    payload: { backend },
  });
}

export function destroyWorker(): void {
  client?.worker.terminate();
  client = null;
}
