import { useEffect, useState } from "react";

interface Highlight {
  code: string;
  language: string;
  html: string;
}

const loadHighlighter = () => import("@/lib/shikiClient");

export function useHighlightedCode(code: string, language: string) {
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }
    let cancelled = false;

    const run = async () => {
      const html = await loadHighlighter()
        .then(({ highlightOnClient }) => highlightOnClient(code, language))
        .catch(() => "");
      if (!cancelled) {
        setHighlight({ code, language, html });
      }
    };
    run();

    return () => {
      cancelled = true;
    };
  }, [code, language]);

  return highlight?.code === code && highlight.language === language
    ? highlight.html
    : "";
}
