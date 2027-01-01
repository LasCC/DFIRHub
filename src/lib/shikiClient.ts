import type { HighlighterCore, LanguageInput } from "shiki/core";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

import { SHIKI_THEMES, shikiLanguage } from "./highlightShared";
import { luceneGrammar } from "./sigma/luceneGrammar";

// Only load grammars emitted by interactive tools. The full bundle includes a WASM engine.
const LANGUAGES = new Map<string, () => LanguageInput>([
  ["bash", () => import("shiki/langs/bash.mjs")],
  ["bat", () => import("shiki/langs/bat.mjs")],
  ["javascript", () => import("shiki/langs/javascript.mjs")],
  ["json", () => import("shiki/langs/json.mjs")],
  ["kusto", () => import("shiki/langs/kusto.mjs")],
  ["lucene", () => luceneGrammar],
  ["powershell", () => import("shiki/langs/powershell.mjs")],
  ["python", () => import("shiki/langs/python.mjs")],
  ["splunk", () => import("shiki/langs/splunk.mjs")],
  ["sql", () => import("shiki/langs/sql.mjs")],
]);

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    langs: [],
    themes: Object.values(SHIKI_THEMES),
  });
  return highlighterPromise;
}

export async function highlighterFor(language: string) {
  const highlighter = await getHighlighter();
  const lang = shikiLanguage(language);
  const loadLanguage = LANGUAGES.get(lang);
  if (typeof loadLanguage !== "function") {
    return { highlighter, lang: "text" };
  }
  if (!highlighter.getLoadedLanguages().includes(lang)) {
    await highlighter.loadLanguage(loadLanguage());
  }
  return { highlighter, lang };
}

/** Highlights code in the browser. Unknown languages render as plain text. */
export async function highlightOnClient(
  code: string,
  language: string
): Promise<string> {
  const { highlighter, lang } = await highlighterFor(language);
  return highlighter.codeToHtml(code, {
    defaultColor: false,
    lang,
    themes: SHIKI_THEMES,
  });
}
