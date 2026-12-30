import { codeToHtml, getSingletonHighlighter } from "shiki";
import type {
  CodeToHastOptions,
  DecorationItem,
  LanguageRegistration,
} from "shiki";
import regexp from "shiki/langs/regexp.mjs";

import { codePalette } from "./highlightPalette";
import { SHIKI_THEMES, shikiLanguage } from "./highlightShared";

// XML and command samples repeat the same pairs of colors thousands of times.
// Only compact exact matches so additional Shiki styles pass through intact.
const classes = new Map<string, string>();
for (const name of Object.keys(
  codePalette.dark
) as (keyof typeof codePalette.dark)[]) {
  const style = `--shiki-dark:${codePalette.dark[name]};--shiki-light:${codePalette.light[name]}`;
  classes.set(style, `tok-${name}`);
}
export const tokenStyles = Array.from(
  classes,
  ([style, name]) => `.shiki .${name}{${style}}`
).join("");

// Bash treats a quoted pattern as one long string. Keep the regex tokens
// visible inside the single-quoted argument generated for each hunt.
const ripgrep = {
  name: "ripgrep",
  scopeName: "source.ripgrep",
  patterns: [
    { match: "^rg\\b", name: "entity.name.function" },
    { match: "--?[a-z-]+", name: "support.type" },
    {
      begin: "'",
      end: "'",
      name: "string.regexp",
      patterns: regexp[0].patterns,
    },
  ],
  repository: regexp[0].repository,
} satisfies LanguageRegistration;

// Shiki has no bundled YARA grammar. These scopes cover the strings and
// file-header conditions used by the static hunting rules.
const yara = {
  name: "yara",
  scopeName: "source.yara",
  repository: {},
  patterns: [
    { match: '"[^"]*"', name: "string.quoted.double" },
    { match: "\\$\\w+\\*?", name: "variable.other" },
    { match: "\\b(?:rule|strings|condition|and|or|of)\\b", name: "keyword" },
    { match: "\\buint(?:16|32)\\b", name: "support.function" },
    { match: "\\b(?:0x[0-9a-fA-F]+|[0-9]+)\\b", name: "constant.numeric" },
  ],
} satisfies LanguageRegistration;

export async function highlightCodeToHtml(
  code: string,
  language: string,
  scrollableParent = false,
  decorations?: DecorationItem[],
  structure: "classic" | "inline" = "classic"
): Promise<string> {
  const options = {
    defaultColor: false,
    decorations,
    lang: shikiLanguage(language),
    structure,
    themes: SHIKI_THEMES,
    tabindex: scrollableParent ? false : 0,
    transformers: [
      {
        span(node) {
          const name = classes.get(String(node.properties.style).toLowerCase());
          if (name) {
            delete node.properties.style;
            node.properties.class = name;
          }
        },
      },
    ],
  } satisfies CodeToHastOptions;
  if (language === "ripgrep" || language === "yara") {
    const highlighter = await getSingletonHighlighter({
      langs: [language === "ripgrep" ? ripgrep : yara],
      themes: Object.values(SHIKI_THEMES),
    });
    return highlighter.codeToHtml(code, options);
  }
  return codeToHtml(code, options);
}
