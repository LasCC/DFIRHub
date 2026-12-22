import type { ConversionRequest } from "./sigma/sigma-converter";
import type { ConversionResult } from "./sigma/types";

declare global {
  interface Window {
    posthog?: {
      capture: (event: string, properties?: Record<string, unknown>) => void;
    };
  }
}

function capture(event: string, properties?: Record<string, unknown>) {
  try {
    window.posthog?.capture(event, properties);
  } catch {
    // A blocked or unavailable SDK must not interrupt the action.
  }
}

// ── Search ──────────────────────────────────────────────────────────────

type SearchSurface = "home" | "global" | "catalog" | "sigmahq";
const SEARCH_IDLE_MS = 600;
const NUMERIC_QUERY = /^\d+$/u;

// Count a settled search or an immediate selection, never both for one query.
// Search text may include case data. Only record counts and public destinations.
export function createSearchTracker(surface: SearchSurface) {
  let timer: number | undefined;
  let pending: (() => void) | undefined;

  function cancel() {
    window.clearTimeout(timer);
    pending = undefined;
  }

  function flush() {
    pending?.();
    cancel();
  }

  function schedule(query: string, resultCount: number, capped = false) {
    cancel();
    const text = query.trim();
    if (!text) {
      return;
    }
    const properties = {
      surface,
      query_length: text.length,
      query_type: NUMERIC_QUERY.test(text) ? "numeric" : "text",
      result_count: resultCount,
      count_capped: capped,
    };
    pending = () => capture("search_query", properties);
    timer = window.setTimeout(flush, SEARCH_IDLE_MS);
  }

  function select(url: string, selectionType = "result") {
    flush();
    capture("search_result_selected", {
      surface,
      selection_type: selectionType,
      url: new URL(url, window.location.origin).pathname,
    });
  }

  return { cancel, flush, schedule, select };
}

export function trackSearchUnavailable(surface: SearchSurface) {
  capture("search_unavailable", { surface });
}

export function trackCategoryFilterUsed(
  category: string,
  surface: SearchSurface
) {
  capture("category_filter_used", { category, surface });
}

// ── Copy Actions ────────────────────────────────────────────────────────

export function trackCopyPath(artifact: string, scope: "single" | "all") {
  capture("copy_path", { artifact, scope });
}

export function trackCopyCommand(
  format: string,
  artifact?: string,
  surface = "artifact"
) {
  capture("copy_command", { format, artifact, surface });
}

export function trackReferenceCopy(kind: string, format?: string) {
  if (format) {
    trackCopyCommand(format, undefined, "reference");
  } else if (kind === "xml") {
    capture("copy_event_xml");
  } else if (kind === "link" || kind === "field") {
    capture("copy_reference", { kind });
  } else {
    capture("copy_path", { kind, scope: kind === "all" ? "all" : "single" });
  }
}

// ── Converter ───────────────────────────────────────────────────────────

export function trackConverterConvert(
  { params, targets }: ConversionRequest,
  multiMode: boolean,
  trigger: "initial" | "automatic" | "manual",
  results: ReadonlyMap<string, ConversionResult>
) {
  const failures = targets.flatMap((backend) => {
    const result = results.get(backend);
    return result?.success && result.query
      ? []
      : [
          {
            backend,
            type: result?.errorType ?? "ConversionError",
            message: result?.error || "No query returned",
          },
        ];
  });
  const successes = targets.length - failures.length;
  capture("converter_convert", {
    backend: multiMode ? "multiple" : targets[0],
    backends: targets,
    multi_mode: multiMode,
    trigger,
    outcome:
      successes === targets.length
        ? "success"
        : successes
          ? "partial"
          : "failure",
    success_count: successes,
    backend_count: targets.length,
    ...(failures.length > 0 && {
      failed_backends: failures.map(({ backend }) => backend),
      error_types: [...new Set(failures.map(({ type }) => type))],
      failures,
      conversion_input: params,
    }),
  });
}

export function trackConverterQueryCopied(backend: string, multiMode: boolean) {
  capture("converter_query_copied", { backend, multi_mode: multiMode });
}

export function trackConverterEngineFailed(message: string) {
  capture("converter_engine_failed", { message });
}

export function trackConverterBackendChanged(
  backend: string,
  action: "select" | "add" | "remove"
) {
  capture("converter_backend_changed", { backend, action });
}

export function trackConverterBackendRequest() {
  capture("converter_backend_request");
}

export function trackConverterExport(format: string, backendCount: number) {
  capture("converter_export", { format, backend_count: backendCount });
}

export function trackConverterInputRejected(language: string) {
  capture("converter_input_rejected", { language });
}

export function trackConverterShareLink() {
  capture("converter_share_link");
}

export function trackSigmaRuleImported(
  source: "sigmahq" | "example" | "file" | "share"
) {
  capture("sigma_rule_imported", { source });
}
