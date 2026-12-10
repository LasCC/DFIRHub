import type { ShikiTransformer } from "shiki/core";

// Shared by build-time (highlight.ts) and browser (shikiClient.ts) highlighting.
// Keep this file free of runtime Shiki imports, so the browser bundle does not
// pull in the full "shiki" package.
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
