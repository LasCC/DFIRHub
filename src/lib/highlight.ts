import { codeToHtml } from "shiki";

import {
  codeTransformers,
  SHIKI_THEMES,
  shikiLanguage,
} from "./highlightShared";

/** Build-time highlighting for Astro pages. The browser uses shikiClient.ts. */
export async function highlightCodeToHtml(
  code: string,
  language: string
): Promise<string> {
  const lang = shikiLanguage(language);
  return await codeToHtml(code, {
    defaultColor: false,
    lang,
    themes: SHIKI_THEMES,
    transformers: [
      ...codeTransformers(lang),
      {
        pre(node) {
          node.properties.tabindex = undefined;
        },
      },
    ],
  });
}
