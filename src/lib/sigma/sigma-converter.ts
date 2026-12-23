import { getBackend } from "./backends";
import { explainConversionError } from "./conversion-errors";
import type { CorrelationSummary } from "./correlation";
import { findCorrelationProblem } from "./correlation";
import { EngineWorker } from "./engine-worker";
import type { ConversionResult, ConvertParams, RuleCheck } from "./types";
import type { SigmaRuntime } from "./worker/pyodide-packages";

export interface ConversionRequest {
  targets: string[];
  correlations: CorrelationSummary | null;
  params: Omit<ConvertParams, "target" | "packageName">;
}

// Different pySigma majors install modules under the same Python names.
// Give each its own interpreter and only start one until a target needs both.
export class SigmaConverter {
  private readonly engines = new Map<SigmaRuntime, EngineWorker>();
  private destroyed = false;
  readonly ready: Promise<string[]>;

  private readonly onProgress: (progress: number, stage: string) => void;
  private readonly onFailure: (message: string) => void;
  private readonly initial: SigmaRuntime;
  constructor(
    onProgress: (progress: number, stage: string) => void,
    onFailure: (message: string) => void,
    initial: SigmaRuntime = "v2"
  ) {
    this.initial = initial;
    this.onProgress = onProgress;
    this.onFailure = onFailure;
    this.ready = this.engine(initial).ready;
  }

  private engine(runtime: SigmaRuntime) {
    if (this.destroyed) {
      throw new Error("Converter destroyed");
    }
    const current = this.engines.get(runtime);
    if (current) {
      return current;
    }
    const engine = new EngineWorker(
      runtime,
      (progress, stage) => {
        if (runtime === this.initial) {
          this.onProgress(progress, stage);
        }
      },
      this.onFailure
    );
    this.engines.set(runtime, engine);
    engine.ready.catch(() => this.engines.delete(runtime));
    return engine;
  }

  destroy() {
    this.destroyed = true;
    for (const engine of this.engines.values()) {
      engine.destroy();
    }
    this.engines.clear();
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
      const result = await this.engine(config.runtime).request({
        type: "convert",
        payload: {
          ...params,
          target: config.preset?.target ?? config.id,
          pipelineNames: config.preset
            ? [config.preset.pipeline]
            : params.pipelineNames,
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
      // Serialize plugin discovery and stop superseded comparisons between targets.
      // oxlint-disable-next-line no-await-in-loop
      results.set(target, await this.convertTarget(request, target));
    }
    return results;
  }

  async validate(
    rule: string,
    runtime = this.initial
  ): Promise<RuleCheck[] | null> {
    if (!rule.trim()) {
      return null;
    }
    try {
      const result = await this.engine(runtime).request({
        type: "validate",
        payload: { ruleYaml: rule },
      });
      return result.success && result.checks ? result.checks : null;
    } catch {
      return null;
    }
  }
}
