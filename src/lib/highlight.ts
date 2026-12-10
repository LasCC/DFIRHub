import { codeToHtml } from "shiki";

import { batchCommandColor, SHIKI_THEMES } from "./highlightShared";

/** Build-time highlighting for Astro pages. The browser uses shikiClient.ts. */
export async function highlightCodeToHtml(
  code: string,
  language: string
): Promise<string> {
  return await codeToHtml(code, {
    defaultColor: false,
    lang: language,
    themes: SHIKI_THEMES,
    transformers: [
      ...(language === "bat" ? [batchCommandColor] : []),
      {
        pre(node) {
          node.properties.tabindex = undefined;
        },
      },
    ],
  });
}
