import { getBackend } from "./backends";
import { explainConversionError } from "./conversion-errors";
import type { CorrelationSummary } from "./correlation";
import { findCorrelationProblem } from "./correlation";
import type {
  ConversionResult,
  ConvertParams,
  ConvertResult,
  RuleCheck,
  ValidateResult,
  WorkerMessage,
  WorkerStatus,
} from "./types";

export interface ConversionRequest {
  targets: string[];
  correlations: CorrelationSummary | null;
  params: Omit<ConvertParams, "target" | "packageName">;
}

const INIT_TIMEOUT_MS = 60_000;

export class SigmaConverter {
  private readonly worker = new Worker(
    new URL("worker/webWorker.ts", import.meta.url),
    {
      type: "module",
    }
  );
  private readonly lifetime = new AbortController();
  readonly ready: Promise<string[]>;

  constructor(
    onProgress: (progress: number, stage: string) => void,
    onFailure: (message: string) => void
  ) {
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
  private request(
    message: Extract<WorkerMessage, { type: "convert" }>
  ): Promise<ConvertResult>;
  private request(
    message: Extract<WorkerMessage, { type: "validate" }>
  ): Promise<ValidateResult>;
  private async request(message: WorkerMessage) {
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

  private async convertTarget(
    { params, correlations }: ConversionRequest,
    backend: string
  ): Promise<ConversionResult> {
    const config = getBackend(backend);
    if (!config) {
      return { success: false, error: `Unknown backend: ${backend}`, backend };
    }

    const correlationProblem = findCorrelationProblem(correlations, config);
    if (correlationProblem) {
      return {
        success: false,
        error: correlationProblem,
        errorType: "CorrelationError",
        backend,
      };
    }

    try {
      const result = await this.request({
        type: "convert",
        payload: {
          ...params,
          target: config.id,
          packageName: config.package,
        },
      });

      return {
        ...result,
        error: result.error ? explainConversionError(result.error) : undefined,
        backend,
      };
    } catch (error: unknown) {
      return {
        success: false,
        errorType: "WorkerError",
        error: explainConversionError(
          error instanceof Error ? error.message : String(error)
        ),
        backend,
      };
    }
  }

  async convertTargets(request: ConversionRequest, signal?: AbortSignal) {
    const results = new Map<string, ConversionResult>();
    for (const target of request.targets) {
      if (signal?.aborted) {
        break;
      }
      // pySigma loads plugins into one interpreter. Finish each target before the next.
      // oxlint-disable-next-line no-await-in-loop
      results.set(target, await this.convertTarget(request, target));
    }
    return results;
  }

  async validate(rule: string): Promise<RuleCheck[] | null> {
    if (!rule.trim()) {
      return null;
    }
    try {
      const result = await this.request({
        type: "validate",
        payload: { ruleYaml: rule },
      });
      return result.success && result.checks ? result.checks : null;
    } catch {
      return null;
    }
  }
}
