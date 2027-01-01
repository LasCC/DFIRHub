export type Monaco = typeof import("monaco-editor");

// Use the same pinned build for the CDN, editor types and offline browser tests.
const vs = `https://cdn.jsdelivr.net/npm/monaco-editor@${import.meta.env.MONACO_VERSION}/min/vs`;
export const MONACO_LOADER = `${vs}/loader.js`;

interface MonacoLoader {
  config: (options: { paths: { vs: string } }) => void;
  (
    modules: string[],
    ready: (monaco: Monaco) => void,
    fail: (error: unknown) => void
  ): void;
}

let loading: Promise<Monaco> | undefined;

function waitForAsset(asset: HTMLScriptElement | HTMLLinkElement) {
  const { promise, resolve, reject } = Promise.withResolvers<Event>();
  asset.addEventListener("load", resolve, { once: true });
  asset.addEventListener("error", reject, { once: true });
  return promise;
}

async function initialize() {
  const script = document.createElement("script");
  script.src = MONACO_LOADER;
  const ready = waitForAsset(script);
  document.body.append(script);
  await ready;

  const loader = (window as typeof window & { require: MonacoLoader }).require;
  loader.config({ paths: { vs } });
  const { promise, resolve, reject } = Promise.withResolvers<Monaco>();
  loader(["vs/editor/editor.main"], resolve, reject);
  const monaco = await promise;
  // Monaco appends a stylesheet just before it resolves. Mounting too soon
  // paints the native IME field above the YAML.
  const styles = document.head.querySelector<HTMLLinkElement>(
    'link[rel="stylesheet"][href$="/vs/editor/editor.main.css"]'
  );
  if (styles && !styles.sheet) {
    await waitForAsset(styles);
  }
  return monaco;
}

export function loadMonaco() {
  loading ??= initialize().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
