import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { trackConverterConvert } from "@/lib/analytics";
import type { CorrelationSummary } from "@/lib/sigma/correlation";
import type {
  ConversionRequest,
  SigmaConverter,
} from "@/lib/sigma/sigma-converter";
import type { ConversionResult } from "@/lib/sigma/types";

import type { ConverterSettings } from "./useConverterSettings";

interface Conversion {
  request: ConversionRequest;
  results?: Map<string, ConversionResult>;
}

const EMPTY_RESULTS = new Map<string, ConversionResult>();

export function useConversion(
  converter: SigmaConverter | null,
  rule: string,
  correlations: CorrelationSummary | null,
  settings: ConverterSettings
) {
  const {
    selectedBackend,
    selectedMulti,
    multiMode,
    selectedPipeline,
    customPipelineYaml,
    backendOptions,
    correlationMethod,
    filterYml,
    autoConvert,
  } = settings;

  const hasTargets = !multiMode || selectedMulti.length > 0;
  const request = useMemo<ConversionRequest | null>(
    () =>
      converter && hasTargets
        ? {
            targets: multiMode ? selectedMulti : [selectedBackend],
            correlations,
            params: {
              ruleYaml: rule,
              pipelineNames: selectedPipeline ? [selectedPipeline] : undefined,
              pipelineYmls: customPipelineYaml.trim()
                ? [customPipelineYaml]
                : undefined,
              backendOptions: Object.keys(backendOptions).length
                ? backendOptions
                : undefined,
              correlationMethod: correlationMethod || undefined,
              filterYml: filterYml.trim() || undefined,
            },
          }
        : null,
    [
      hasTargets,
      converter,
      rule,
      selectedBackend,
      selectedMulti,
      multiMode,
      selectedPipeline,
      customPipelineYaml,
      backendOptions,
      correlationMethod,
      filterYml,
      correlations,
    ]
  );

  const [conversion, setConversion] = useState<Conversion | null>(null);
  const pending = useRef<{
    request: ConversionRequest;
    owner: AbortController;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasAutoConverted = useRef(false);
  const convert = useCallback(
    async (trigger: "initial" | "automatic" | "manual" = "manual") => {
      if (!request || !converter?.isReady()) {
        return false;
      }
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
      hasAutoConverted.current = true;
      pending.current?.owner.abort();
      const owner = new AbortController();
      pending.current = { request, owner };
      setConversion({ request });
      const results = await converter.convertTargets(request, owner.signal);
      if (owner.signal.aborted) {
        return false;
      }
      setConversion({ request, results });
      const successes = [...results.values()].filter(
        (result) => result.success && result.query
      );
      trackConverterConvert(
        request.targets,
        multiMode,
        trigger,
        successes.length
      );
      return true;
    },
    [converter, request, multiMode]
  );

  useLayoutEffect(
    () => () => {
      if (pending.current?.request === request) {
        pending.current.owner.abort();
        pending.current = null;
      }
    },
    [request]
  );

  // Auto-convert on first load (one-shot: run immediately when Pyodide is ready)
  useEffect(() => {
    if (!request || (hasAutoConverted.current && !autoConvert)) {
      return;
    }
    // Auto-convert with debounce (when toggle is on)
    const timeout = setTimeout(
      () => {
        convert(hasAutoConverted.current ? "automatic" : "initial");
      },
      hasAutoConverted.current ? 500 : 0
    );
    timer.current = timeout;
    return () => clearTimeout(timeout);
  }, [request, autoConvert, convert]);

  const current = conversion?.request === request ? conversion : null;
  const results = current?.results ?? EMPTY_RESULTS;
  // Gather all successful conversions for export
  const exportConversions = useMemo(() => {
    const queries = new Map<string, string>();
    for (const [backend, result] of results) {
      if (result.success && result.query) {
        queries.set(backend, result.query);
      }
    }
    return queries;
  }, [results]);
  return {
    hasTargets,
    convert,
    results,
    exportConversions,
    isConverting: Boolean(current && !current.results),
  };
}
