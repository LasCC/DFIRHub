import { Check, Copy, WrapText } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useHighlightedCode } from "@/hooks/useHighlightedCode";
import { trackConverterQueryCopied } from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { ConversionResult } from "@/lib/sigma/types";

import { Converting } from "./ConversionFlow";
import { ConversionProblem } from "./ConversionProblem";
import { TargetIcon } from "./TargetIcon";

export interface OutputContext {
  rule: ParsedRule;
  onRevealLine: (line: number) => void;
  onRetry: () => void;
}

interface OutputPanelProps {
  context: OutputContext;
  backendId: string;
  engineStatus?: ReactNode;
  exportMenu?: ReactNode;
  result?: ConversionResult;
  isLoading: boolean;
  multiMode?: boolean;
}

export const OutputPanel = ({
  backendId,
  context,
  engineStatus,
  exportMenu,
  result,
  isLoading,
  multiMode = false,
}: OutputPanelProps) => {
  const config = getBackend(backendId);
  const backend = config?.name ?? backendId;
  const language = config?.highlightLanguage ?? "text";
  const query = !isLoading && result?.success ? (result.query ?? "") : "";
  const [wrap, setWrap] = useState(true);
  const error = !isLoading && result?.error;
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
            data-copied={copied}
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
      {engineStatus}
      {!engineStatus && isLoading && !multiMode && (
        <Converting target={backendId} name={`to ${backend}`} />
      )}
      {error && result && (
        <ConversionProblem
          compact={multiMode}
          context={context}
          result={result}
        />
      )}
      {!(engineStatus || isLoading || error) && (
        <div className="min-w-0 flex-1 p-4 wrap-anywhere">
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
          {!query && (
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
          <span className="flex items-center gap-2 pl-2 text-muted-foreground text-xs tabular-nums">
            {config?.extension && (
              <span className="font-medium uppercase">{config.extension}</span>
            )}
            <span>
              {query.length.toLocaleString()}{" "}
              {query.length === 1 ? "character" : "characters"}
            </span>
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
