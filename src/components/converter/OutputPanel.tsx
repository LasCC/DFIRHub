import { AlertTriangle, Check, Copy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getSingletonHighlighter } from "shiki";

import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { SHIKI_THEMES } from "@/lib/highlight";
import { luceneGrammar } from "@/lib/sigma/luceneGrammar";

interface OutputPanelProps {
  query: string;
  error?: string;
  backend: string;
  language: string;
  isLoading?: boolean;
}

const shikiLangMap: Record<string, string> = {
  carbonblack: "lucene",
  crowdstrike: "kusto",
  eql: "python",
  esql: "sql",
  json: "json",
  kql: "kusto",
  lucene: "lucene",
  ppl: "sql",
  python: "python",
  sentinelone: "sql",
  splunk: "kusto",
  xql: "sql",
  "yara-l": "javascript",
};

export function OutputPanel({
  query,
  error,
  backend,
  language,
  isLoading,
}: OutputPanelProps) {
  const [copied, triggerCopied] = useCopyFeedback();
  const [highlightedHtml, setHighlightedHtml] = useState<string>("");

  const handleCopy = useCallback(async () => {
    if (!query) {
      return;
    }
    await navigator.clipboard.writeText(query);
    triggerCopied();
  }, [query, triggerCopied]);

  useEffect(() => {
    if (!query || error || isLoading) {
      setHighlightedHtml("");
      return;
    }

    let cancelled = false;

    async function highlight() {
      try {
        const lang = shikiLangMap[language] ?? "text";
        const highlighter = await getSingletonHighlighter({
          langs: [lang === "lucene" ? luceneGrammar : lang],
          themes: Object.values(SHIKI_THEMES),
        });
        const html = highlighter.codeToHtml(query, {
          defaultColor: false,
          lang,
          themes: SHIKI_THEMES,
        });
        if (!cancelled) {
          setHighlightedHtml(html);
        }
      } catch {
        if (!cancelled) {
          setHighlightedHtml("");
        }
      }
    }

    highlight();

    return () => {
      cancelled = true;
    };
  }, [query, language, error, isLoading]);

  return (
    <div className="flex h-full flex-col bg-sunken">
      <div className="flex items-center justify-between border-overlay/[0.06] border-b px-4 py-2">
        <span className="font-medium text-sm text-foreground">
          {backend} query
        </span>
        {query && (
          <button
            aria-label={copied ? "Copied" : "Copy query to clipboard"}
            className="flex items-center gap-1.5 rounded-md border border-overlay/[0.06] bg-overlay/[0.04] px-2 py-1 text-muted-foreground text-xs transition-all hover:border-overlay/[0.1] hover:text-foreground"
            onClick={handleCopy}
            type="button"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-primary" />
                <span className="text-primary">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto p-4">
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
              className="[&_pre]:!bg-transparent [&_pre]:whitespace-pre-wrap [&_pre]:font-mono [&_pre]:text-sm [&_pre]:leading-relaxed [&_code]:!bg-transparent"
              dangerouslySetInnerHTML={{ __html: highlightedHtml }}
            />
          ) : (
            <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-foreground">
              {query}
            </pre>
          ))}
        {!(query || error || isLoading) && (
          <p className="text-muted-foreground text-sm">
            Your query will appear here.
          </p>
        )}
      </div>
    </div>
  );
}
