import type { HighlighterCore, LanguageInput } from "shiki/core";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

import {
  codeTransformers,
  SHIKI_THEMES,
  shikiLanguage,
} from "./highlightShared";
import { luceneGrammar } from "./sigma/luceneGrammar";

// The full "shiki" bundle loads a 600 KB WebAssembly regex engine and a chunk
// for every language. In the browser, use the JavaScript engine (same output
// for these grammars) and load only the languages the tools emit.
const LANGUAGES: Partial<Record<string, () => LanguageInput>> = {
  bash: () => import("@shikijs/langs/bash"),
  bat: () => import("@shikijs/langs/bat"),
  javascript: () => import("@shikijs/langs/javascript"),
  json: () => import("@shikijs/langs/json"),
  kusto: () => import("@shikijs/langs/kusto"),
  lucene: () => luceneGrammar,
  powershell: () => import("@shikijs/langs/powershell"),
  python: () => import("@shikijs/langs/python"),
  sql: () => import("@shikijs/langs/sql"),
  xml: () => import("@shikijs/langs/xml"),
  yaml: () => import("@shikijs/langs/yaml"),
};

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    langs: [],
    themes: [
      import("@shikijs/themes/vesper"),
      import("@shikijs/themes/github-light"),
    ],
  });
  return highlighterPromise;
}

/** Highlights code in the browser. Unknown languages render as plain text. */
export async function highlightOnClient(
  code: string,
  language: string
): Promise<string> {
  const highlighter = await getHighlighter();
  const grammar = shikiLanguage(language);
  const loadLanguage = LANGUAGES[grammar];
  const lang = loadLanguage ? grammar : "text";
  if (loadLanguage && !highlighter.getLoadedLanguages().includes(lang)) {
    await highlighter.loadLanguage(loadLanguage());
  }
  return highlighter.codeToHtml(code, {
    defaultColor: false,
    lang,
    themes: SHIKI_THEMES,
    transformers: codeTransformers(lang),
  });
}
