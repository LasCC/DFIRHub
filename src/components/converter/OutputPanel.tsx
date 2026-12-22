import { AlertTriangle, Check, Copy, WrapText } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useHighlightedCode } from "@/hooks/useHighlightedCode";
import { trackConverterQueryCopied } from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import type { ConversionResult } from "@/lib/sigma/types";

import { TargetIcon } from "./TargetIcon";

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
  const [wrap, setWrap] = useState(true);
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
          <TargetIcon id={backendId} />
          <span>
            {backend}
            <span className="converter-action-label"> query</span>
          </span>
        </h2>
        <div className="flex shrink-0 items-center gap-1">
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
        <div className="min-w-0 flex-1 p-4 wrap-anywhere">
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
            <div
              className="converter-query-code scrollbar-thin"
              data-wrap={wrap}
            >
              {highlightedHtml ? (
                <div dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
              ) : (
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll unwrapped queries while Shiki loads.
                <pre tabIndex={0}>
                  <code>{query}</code>
                </pre>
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
      {!multiMode && query && (
        <div className="converter-footer justify-between">
          <span className="pl-2 text-muted-foreground text-xs tabular-nums">
            {config?.extension && (
              <span className="uppercase">{config.extension} · </span>
            )}
            {query.length.toLocaleString()} characters
          </span>
          <button
            type="button"
            className="converter-utility"
            aria-pressed={wrap}
            onClick={() => setWrap((value) => !value)}
          >
            <WrapText aria-hidden="true" size={15} />
            Wrap lines
          </button>
        </div>
      )}
    </section>
  );
};
