import { codeToHtml } from "shiki";
import type { DecorationItem } from "shiki";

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

export function highlightCodeToHtml(
  code: string,
  language: string,
  scrollableParent = false,
  decorations?: DecorationItem[]
): Promise<string> {
  const lang = shikiLanguage(language);
  return codeToHtml(code, {
    defaultColor: false,
    decorations,
    lang,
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
  });
}
