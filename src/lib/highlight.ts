import { codeToHtml } from "shiki";

import { SHIKI_THEMES, shikiLanguage } from "./highlightShared";

/** Build-time highlighting for Astro pages. The browser uses shikiClient.ts. */
export async function highlightCodeToHtml(
  code: string,
  language: string,
  scrollableParent = false
): Promise<string> {
  const lang = shikiLanguage(language);
  return await codeToHtml(code, {
    defaultColor: false,
    lang,
    themes: SHIKI_THEMES,
    transformers: [
      {
        pre(node) {
          // The XML sample has a scrollable parent with its own tab stop.
          node.properties.tabindex = scrollableParent ? undefined : 0;
        },
      },
    ],
  });
}
