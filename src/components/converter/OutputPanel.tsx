import { AlertTriangle } from "lucide-react";
import { useCallback } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useHighlightedCode } from "@/hooks/useHighlightedCode";
import { trackConverterQueryCopied } from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import type { ConversionResult } from "@/lib/sigma/types";

interface OutputPanelProps {
  backendId: string;
  result?: ConversionResult;
  isLoading?: boolean;
  multiMode?: boolean;
}

export const OutputPanel = ({
  backendId,
  result,
  isLoading,
  multiMode = false,
}: OutputPanelProps) => {
  const config = getBackend(backendId);
  const backend = config?.name ?? backendId;
  const language = config?.highlightLanguage ?? "text";
  const query = result?.query ?? "";
  const error = result?.error;
  const [copiedQuery, triggerCopied] = useCopyFeedbackKeyed<string>();
  const copied = query === copiedQuery;
  const highlightedHtml = useHighlightedCode(
    error || isLoading ? "" : query,
    language
  );

  const handleCopy = useCallback(async () => {
    if (!query) {
      return;
    }
    await navigator.clipboard.writeText(query);
    trackConverterQueryCopied(backendId, multiMode);
    triggerCopied(query);
  }, [backendId, multiMode, query, triggerCopied]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="converter-pane-heading">
        <h2>{backend} query</h2>
        {query && (
          <button
            aria-label={copied ? "Copied" : "Copy query to clipboard"}
            className="converter-copy"
            onClick={handleCopy}
            type="button"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
      <div className="scrollbar-thin flex-1 overflow-auto p-4 wrap-anywhere sm:px-5">
        {isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            Converting…
          </div>
        )}
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-destructive text-sm">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0"
            />
            <p className="whitespace-pre-wrap leading-5 [overflow-wrap:anywhere]">
              {error}
            </p>
          </div>
        )}
        {query &&
          !error &&
          !isLoading &&
          (highlightedHtml ? (
            <div
              className="[&_pre]:bg-transparent! [&_code]:bg-transparent!"
              dangerouslySetInnerHTML={{ __html: highlightedHtml }}
            />
          ) : (
            <pre>{query}</pre>
          ))}
        {!(query || error || isLoading) && (
          <p className="text-muted-foreground text-sm">
            Your query will appear here.
          </p>
        )}
      </div>
    </div>
  );
};
