import type {
  HighlighterCore,
  LanguageInput,
  ShikiTransformer,
} from "shiki/core";
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

import { SHIKI_THEMES } from "./highlightShared";
import { luceneGrammar } from "./sigma/luceneGrammar";

// The full "shiki" bundle loads a 600 KB WebAssembly regex engine and a chunk
// for every language. In the browser, use the JavaScript engine (same output
// for these grammars) and load only the languages the tools emit.
const LANGUAGES: Record<string, () => LanguageInput> = {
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
  language: string,
  transformers: ShikiTransformer[] = []
): Promise<string> {
  const highlighter = await getHighlighter();
  const loadLanguage = LANGUAGES[language];
  const lang = loadLanguage ? language : "text";
  if (loadLanguage && !highlighter.getLoadedLanguages().includes(language)) {
    await highlighter.loadLanguage(loadLanguage());
  }
  return highlighter.codeToHtml(code, {
    defaultColor: false,
    lang,
    themes: SHIKI_THEMES,
    transformers,
  });
}
