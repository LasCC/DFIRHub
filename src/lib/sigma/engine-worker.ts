import type {
  ConvertResult,
  ValidateResult,
  WorkerMessage,
  WorkerStatus,
} from "./types";
import type { SigmaRuntime } from "./worker/pyodide-packages";

const INIT_TIMEOUT_MS = 60_000;

export class EngineWorker {
  private readonly worker: Worker;
  private readonly lifetime = new AbortController();
  readonly ready: Promise<string[]>;

  constructor(
    runtime: SigmaRuntime,
    onProgress: (progress: number, stage: string) => void,
    onFailure: (message: string) => void
  ) {
    this.worker = new Worker(new URL("worker/webWorker.ts", import.meta.url), {
      type: "module",
      name: runtime,
    });
    const { promise, resolve, reject } = Promise.withResolvers<string[]>();
    const timeout = setTimeout(() => {
      this.destroy(
        new Error(
          "Initialization timed out after 60 seconds. Check your network connection and try again."
        )
      );
    }, INIT_TIMEOUT_MS);
    this.ready = promise.finally(() => clearTimeout(timeout));
    const { signal } = this.lifetime;
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });

    let started = false;
    this.worker.onmessage = ({ data }: MessageEvent<WorkerStatus>) => {
      if (data.type === "ready") {
        started = true;
        resolve(data.pipelines);
      } else if (data.type === "failed") {
        this.destroy(new Error(data.error));
      } else {
        onProgress(data.progress, data.stage);
      }
    };
    this.worker.onerror = (event) => {
      const error = new Error(
        event.message || "The conversion worker stopped."
      );
      this.destroy(error);
      if (started) {
        onFailure(error.message);
      }
    };
  }

  destroy(reason = new Error("Converter destroyed")) {
    this.worker.terminate();
    this.lifetime.abort(reason);
  }

  // A dedicated reply port keeps concurrent validation and conversion independent.
  request(
    message: Extract<WorkerMessage, { type: "convert" }>
  ): Promise<ConvertResult>;
  request(
    message: Extract<WorkerMessage, { type: "validate" }>
  ): Promise<ValidateResult>;
  async request(message: WorkerMessage) {
    await this.ready;
    const { signal } = this.lifetime;
    signal.throwIfAborted();
    const { port1, port2 } = new MessageChannel();
    const { promise, resolve, reject } = Promise.withResolvers<
      ConvertResult | ValidateResult
    >();
    const cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel);
    port1.onmessage = ({ data }) => resolve(data);
    try {
      this.worker.postMessage(message, [port2]);
      return await promise;
    } finally {
      port1.close();
      signal.removeEventListener("abort", cancel);
    }
  }
}
