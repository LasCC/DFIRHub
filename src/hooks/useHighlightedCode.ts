import { useEffect, useState } from "react";

import { createHighlightWorker } from "@/lib/highlightWorker";

interface Highlight {
  code: string;
  language: string;
  html: string;
}

// All comparison panes use the same highlighter and grammar cache. Give each
// query its own reply port so a late reply cannot replace a newer result.
let worker: Worker | undefined;

function queryWorker() {
  if (!worker) {
    worker = createHighlightWorker();
    const release = () => {
      worker?.terminate();
      worker = undefined;
      document.removeEventListener("astro:before-swap", release);
    };
    document.addEventListener("astro:before-swap", release);
    worker.onerror = release;
  }
  return worker;
}

export function useHighlightedCode(code: string, language: string) {
  const [highlight, setHighlight] = useState<Highlight | null>(null);

  useEffect(() => {
    if (!code) {
      return;
    }
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<string>) => {
      setHighlight({ code, language, html: data });
      port1.close();
    };
    try {
      queryWorker().postMessage({ code, language }, [port2]);
    } catch {
      // Keep plain text available when workers are blocked.
      port1.close();
      port2.close();
    }
    return () => port1.close();
  }, [code, language]);

  return highlight?.code === code && highlight.language === language
    ? highlight.html
    : "";
}
