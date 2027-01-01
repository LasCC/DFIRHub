// One worker entry keeps Shiki and its lazy grammars out of the main thread
// and avoids bundling them again for the converter's short queries.
export function createHighlightWorker() {
  return new Worker(new URL("scriptHighlightWorker.ts", import.meta.url), {
    type: "module",
  });
}
