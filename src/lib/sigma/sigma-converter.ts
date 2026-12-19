import { getBackend } from "./backends";
import { explainConversionError } from "./conversion-errors";
import type { CorrelationSummary } from "./correlation";
import { findCorrelationProblem, readCorrelations } from "./correlation";
import type {
  ConversionResult,
  ConvertParams,
  PipelineInfo,
  RuleCheck,
  WorkerStatus,
} from "./types";
import {
  addStatusListener,
  destroyWorker,
  convert as workerConvert,
  getAvailablePipelines as workerGetPipelines,
  validate as workerValidate,
} from "./worker/workerApi";

type ProgressCallback = (progress: number, stage: string) => void;
type ConversionOptions = Pick<
  ConvertParams,
  "filterYml" | "correlationMethod" | "backendOptions"
>;

export interface ConversionRequest {
  targets: string[];
  correlations: CorrelationSummary | null;
  params: Omit<ConvertParams, "target" | "packageName">;
}

const INIT_TIMEOUT_MS = 60_000;

export class SigmaConverter {
  private ready = false;
  private progressCallbacks: ProgressCallback[] = [];
  private initializing: Promise<void> | null = null;
  private cancelInitialization?: () => void;

  onProgress(callback: ProgressCallback): void {
    this.progressCallbacks.push(callback);
  }

  isReady(): boolean {
    return this.ready;
  }

  async initialize(): Promise<void> {
    if (this.ready) {
      return;
    }
    this.initializing ??= this.startWorker();
    await this.initializing;
  }

  private async startWorker() {
    const { promise, resolve, reject } = Promise.withResolvers<WorkerStatus>();
    this.cancelInitialization = () => reject(new Error("Converter destroyed"));
    const timeout = setTimeout(() => {
      reject(
        new Error(
          "Initialization timed out after 60 seconds. Check your network connection and try again."
        )
      );
    }, INIT_TIMEOUT_MS);

    let unsubscribe: VoidFunction | undefined;
    try {
      unsubscribe = addStatusListener((status) => {
        for (const notify of this.progressCallbacks) {
          notify(status.progress, status.stage);
        }
        if (status.ready) {
          resolve(status);
        } else if (status.stage.startsWith("Error:")) {
          reject(new Error(status.stage));
        }
      });
      await promise;
      this.ready = true;
    } finally {
      clearTimeout(timeout);
      unsubscribe?.();
      this.cancelInitialization = undefined;
      this.initializing = null;
    }
  }

  private async convertTarget(
    { params, correlations }: ConversionRequest,
    backend: string
  ): Promise<ConversionResult> {
    if (!this.ready) {
      return { success: false, error: "Converter not initialized", backend };
    }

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

    // A method picked for another target would make pySigma fail.
    const correlationMethod = config.correlationMethods?.includes(
      params.correlationMethod ?? ""
    )
      ? params.correlationMethod
      : undefined;

    try {
      const result = await workerConvert({
        ...params,
        target: config.id,
        packageName: config.package,
        correlationMethod,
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
    await request.targets.reduce(async (previous, target) => {
      await previous;
      if (!signal?.aborted) {
        results.set(target, await this.convertTarget(request, target));
      }
    }, Promise.resolve());
    return results;
  }

  convert(
    rule: string,
    backend: string,
    pipelineNames?: string[],
    pipelineYmls?: string[],
    options?: ConversionOptions
  ): Promise<ConversionResult> {
    return this.convertTarget(
      {
        targets: [backend],
        correlations: readCorrelations(rule),
        params: { ruleYaml: rule, pipelineNames, pipelineYmls, ...options },
      },
      backend
    );
  }

  convertMulti(
    rule: string,
    backendIds: string[],
    pipelineNames?: string[],
    pipelineYmls?: string[],
    options?: ConversionOptions
  ): Promise<Map<string, ConversionResult>> {
    return this.convertTargets({
      targets: backendIds,
      correlations: readCorrelations(rule),
      params: { ruleYaml: rule, pipelineNames, pipelineYmls, ...options },
    });
  }

  async validate(rule: string): Promise<RuleCheck[] | null> {
    if (!(this.ready && rule.trim())) {
      return null;
    }
    try {
      const result = await workerValidate(rule);
      return result.success && result.checks ? result.checks : null;
    } catch {
      return null;
    }
  }

  async getAvailablePipelines(backend?: string): Promise<PipelineInfo[]> {
    return this.ready ? workerGetPipelines(backend) : [];
  }

  destroy(): void {
    this.ready = false;
    this.progressCallbacks = [];
    this.cancelInitialization?.();
    destroyWorker();
  }
}
