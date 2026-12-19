import { AlertTriangle, Check, Copy, SquareTerminal } from "lucide-react";
import type { ReactNode } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useHighlightedCode } from "@/hooks/useHighlightedCode";
import { trackConverterQueryCopied } from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import type { ConversionResult } from "@/lib/sigma/types";

interface OutputPanelProps {
  backendId: string;
  engineStatus?: ReactNode;
  exportMenu?: ReactNode;
  result?: ConversionResult;
  isLoading: boolean;
  multiMode?: boolean;
}

export const OutputPanel = ({
  backendId,
  engineStatus,
  exportMenu,
  result,
  isLoading,
  multiMode = false,
}: OutputPanelProps) => {
  const config = getBackend(backendId);
  const backend = config?.name ?? backendId;
  const language = config?.highlightLanguage ?? "text";
  const query = result?.success ? (result.query ?? "") : "";
  const error = result?.error;
  const [feedback, showFeedback] = useCopyFeedbackKeyed<{
    query: string;
    success: boolean;
  }>(3000);
  const copied = feedback?.query === query && feedback.success;
  const highlightedHtml = useHighlightedCode(query, language);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(query);
    } catch {
      showFeedback({ query, success: false });
      return;
    }
    showFeedback({ query, success: true });
    trackConverterQueryCopied(backendId, multiMode);
  }

  return (
    <section className="converter-query">
      <div className="converter-pane-heading">
        <h2>
          <SquareTerminal aria-hidden="true" size={17} />
          <span>
            {backend}
            <span className="max-sm:sr-only"> query</span>
          </span>
        </h2>
        <div className="flex items-center gap-1 sm:gap-2">
          {exportMenu}
          <button
            aria-label={copied ? "Copied" : `Copy query for ${backend}`}
            className="converter-copy"
            disabled={!query}
            onClick={handleCopy}
            type="button"
          >
            {copied ? (
              <Check aria-hidden="true" size={15} />
            ) : (
              <Copy aria-hidden="true" size={15} />
            )}
            <span aria-live="polite">{copied ? "Copied" : "Copy query"}</span>
          </button>
        </div>
      </div>
      {engineStatus ?? (
        <div className="p-4 wrap-anywhere sm:px-5">
          {isLoading && !multiMode && (
            <output className="converter-converting text-sm font-medium">
              Converting rule…
            </output>
          )}
          {error && (
            <div
              className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-destructive text-sm"
              role="alert"
            >
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <p className="whitespace-pre-wrap leading-5 [overflow-wrap:anywhere]">
                {error}
              </p>
            </div>
          )}
          {feedback?.query === query && !feedback.success && (
            <p className="mb-2 text-destructive text-sm" role="alert">
              Clipboard access failed. Select the query and copy it manually.
            </p>
          )}
          {query && (
            <div className="converter-query-code">
              {highlightedHtml ? (
                <div
                  className="[&_pre]:bg-transparent! [&_code]:bg-transparent!"
                  dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                />
              ) : (
                <pre>{query}</pre>
              )}
            </div>
          )}
          {!(query || error || isLoading) && (
            <output className="text-muted-foreground text-sm">
              {result
                ? "The converter returned no query."
                : "Select Convert to update the query."}
            </output>
          )}
        </div>
      )}
    </section>
  );
};
