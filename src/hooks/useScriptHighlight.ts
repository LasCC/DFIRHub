import { useEffect, useRef, useState } from "react";

import type { CodeBlockProps } from "../lib/highlightShared";

type VisibleTokens = Map<number, Uint32Array>;

interface Highlight extends CodeBlockProps {
  blocks: VisibleTokens;
}

// A large Batch script would mount over 60,000 spans. Leave every character in
// the document for Find and selection, but style only the nearby lines.
function observeBlocks(
  root: HTMLElement,
  blocks: Uint32Array[],
  render: (visible: VisibleTokens) => void
) {
  const visible: VisibleTokens = new Map();
  const paint = () => {
    // Replacing a text node under a selection can cancel a drag or browser Find.
    const selection = document.getSelection();
    if (
      selection &&
      !selection.isCollapsed &&
      selection.containsNode(root, true)
    ) {
      document.addEventListener("selectionchange", paint, { once: true });
      return;
    }
    render(new Map(visible));
  };
  const indexes = new Map<Element, number>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const index = indexes.get(entry.target);
        if (index === undefined) {
          continue;
        }
        if (entry.isIntersecting) {
          visible.set(index, blocks[index]);
        } else {
          visible.delete(index);
        }
      }
      paint();
    },
    { root, rootMargin: "600px 0px" }
  );
  root.querySelectorAll("code > span").forEach((element, index) => {
    indexes.set(element, index);
    observer.observe(element);
  });
  return () => {
    observer.disconnect();
    document.removeEventListener("selectionchange", paint);
  };
}

export function useScriptHighlight({ code, language }: CodeBlockProps) {
  const pre = useRef<HTMLPreElement>(null);
  const [result, setResult] = useState<Highlight>();
  useEffect(() => {
    const root = pre.current;
    if (!root || !("IntersectionObserver" in window)) {
      return;
    }
    let worker: Worker | undefined;
    let disconnect: (() => void) | undefined;
    // A changed input cancels even a running grammar scan. Leave the readable
    // text in place if the worker or a language module can't load.
    const timer = setTimeout(() => {
      try {
        worker = new Worker(
          new URL("../lib/scriptHighlightWorker.ts", import.meta.url),
          {
            type: "module",
          }
        );
        worker.onmessage = ({ data }: MessageEvent<Uint32Array[]>) => {
          worker?.terminate();
          disconnect = observeBlocks(root, data, (blocks) =>
            setResult({ code, language, blocks })
          );
        };
        worker.onerror = () => worker?.terminate();
        worker.postMessage({ code, language }, []);
      } catch {
        worker?.terminate();
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      worker?.terminate();
      disconnect?.();
    };
  }, [code, language]);

  const highlight =
    result?.code === code && result.language === language
      ? result.blocks
      : undefined;
  return { pre, highlight };
}
