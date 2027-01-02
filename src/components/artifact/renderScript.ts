import type { CodeBlockProps } from "../../lib/highlightShared";
import { createHighlightWorker } from "../../lib/highlightWorker";
import { scriptBlocks, tokenNames } from "../../lib/scriptBlocks";

function paintBlock(node: HTMLElement, text: string, ranges: Uint32Array) {
  const tokens: (Node | string)[] = [];
  let previous = 0;
  for (let i = 0; i < ranges.length; i += 3) {
    const from = ranges[i];
    const to = ranges[i + 1];
    const token = document.createElement("span");
    token.className = `tok-${tokenNames[ranges[i + 2]]}`;
    token.textContent = text.slice(from, to);
    tokens.push(text.slice(previous, from), token);
    previous = to;
  }
  tokens.push(text.slice(previous));
  node.replaceChildren(...tokens);
}

// Leave the full script searchable and selectable. A large Batch script would
// otherwise create 60,000 spans, so color only the blocks near the viewport.
export function renderScript(
  pre: HTMLPreElement,
  code: string,
  language: CodeBlockProps["language"]
) {
  const { texts, blockEnds } = scriptBlocks(code);
  const nodes = texts.map((text) => {
    const node = document.createElement("span");
    // Inline blocks preserve the original line breaks in innerText.
    node.className = "inline-block w-full align-top";
    node.textContent = text;
    return node;
  });
  pre.querySelector("code")?.replaceChildren(...nodes);
  if (!("Worker" in window && "IntersectionObserver" in window)) {
    return;
  }

  let worker: Worker | undefined;
  let observer: IntersectionObserver | undefined;
  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    try {
      worker = createHighlightWorker();
      worker.onerror = () => worker?.terminate();
      worker.onmessage = ({ data }: MessageEvent<Uint32Array[]>) => {
        worker?.terminate();
        const indexes = new Map<Element, number>(
          nodes.map((node, index) => [node, index])
        );
        const pending = new Map<Element, boolean>();
        const paint = () => {
          // Don't cancel a drag or browser Find by replacing selected text.
          const selection = document.getSelection();
          if (
            selection &&
            !selection.isCollapsed &&
            selection.containsNode(pre, true)
          ) {
            document.addEventListener("selectionchange", paint, {
              once: true,
              signal: controller.signal,
            });
            return;
          }
          for (const [element, visible] of pending) {
            const index = indexes.get(element);
            if (index === undefined || !data[index]) {
              continue;
            }
            const node = nodes[index];
            if (visible) {
              paintBlock(node, texts[index], data[index]);
            } else if (node.childElementCount) {
              node.textContent = texts[index];
            }
          }
          pending.clear();
        };
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              pending.set(entry.target, entry.isIntersecting);
            }
            paint();
          },
          { root: pre, rootMargin: "600px 0px" }
        );
        for (const node of nodes) {
          observer.observe(node);
        }
      };
      worker.postMessage({ code, language, blockEnds }, []);
    } catch {
      // The unstyled script remains readable and copyable.
      worker?.terminate();
    }
  }, 120);
  return () => {
    window.clearTimeout(timer);
    worker?.terminate();
    observer?.disconnect();
    controller.abort();
  };
}
