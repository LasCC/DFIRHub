import { useEffect, useState } from "react";

import { highlightOnClient } from "@/lib/shikiClient";

interface Highlight {
  code: string;
  language: string;
  html: string;
}

export function useHighlightedCode(code: string, language: string) {
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }
    let cancelled = false;

    const run = async () => {
      const html = await highlightOnClient(code, language).catch(() => "");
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
