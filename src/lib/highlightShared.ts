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

const batchCommandColor: ShikiTransformer = {
  span(node, _line, col, _lineElement, token) {
    if (col === 0 && BATCH_COMMANDS.has(token.content.toLowerCase())) {
      node.properties.style = COMMAND_STYLE;
    }
  },
};

export type CodeLanguage =
  | "powershell"
  | "batch"
  | "bash"
  | "shell"
  | "text"
  | "xml";

export interface CodeBlockProps {
  code: string;
  language: CodeLanguage;
}

export function shikiLanguage(language: string): string {
  if (language === "batch") {
    return "bat";
  }
  return language === "shell" ? "bash" : language;
}

export function codeTransformers(language: string): ShikiTransformer[] {
  return language === "bat" ? [batchCommandColor] : [];
}
