import { codeToHtml } from "shiki";
import type { ShikiTransformer } from "shiki";

export const SHIKI_THEMES = {
  dark: "vesper",
  light: "github-light",
} as const;

// Vesper shows batch keywords in gray, so "reg" at the start of a line read
// dimmer than a PowerShell cmdlet. Give it the theme's function colors.
const BATCH_COMMANDS = new Set(["reg"]);
const COMMAND_STYLE = "--shiki-dark:#FFC799;--shiki-light:#6F42C1";

export const batchCommandColor: ShikiTransformer = {
  span(node, _line, col, _lineElement, token) {
    if (col === 0 && BATCH_COMMANDS.has(token.content.toLowerCase())) {
      node.properties.style = COMMAND_STYLE;
    }
  },
};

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
