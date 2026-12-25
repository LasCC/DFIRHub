import type { ThemeRegistration } from "shiki/core";

import { codePalette } from "./highlightPalette";
import type { CodeTheme } from "./highlightPalette";

// Shared by build-time (highlight.ts) and browser (shikiClient.ts) highlighting.
// Keep this file free of runtime Shiki imports, so the browser bundle does not
// pull in the full "shiki" package.
function syntaxTheme(type: CodeTheme): ThemeRegistration {
  const ink = codePalette[type];
  const color = (foreground: string, ...scope: string[]) => ({
    scope,
    settings: { foreground },
  });
  return {
    name: `dfirhub-${type}`,
    type,
    fg: ink.text,
    bg: ink.background,
    settings: [
      color(ink.comment, "comment", "punctuation.definition.comment"),
      color(ink.punctuation, "punctuation", "variable.other.member"),
      color(
        ink.keyword,
        "keyword",
        "storage",
        "punctuation.separator.key-value"
      ),
      color(
        ink.command,
        "support.function",
        "support.class",
        "entity.name.function",
        "entity.name.tag",
        "keyword.command",
        "keyword.control.shell.builtin"
      ),
      color(
        ink.variable,
        "variable",
        "support.variable",
        "punctuation.definition.variable",
        "entity.other.attribute-name",
        "entity.name.tag.field.lucene",
        "support.type.property-name.json"
      ),
      color(ink.string, "string", "punctuation.definition.string"),
      color(ink.constant, "constant", "support.type", "entity.name.type"),
      color(ink.error, "invalid"),
    ],
  };
}

export const SHIKI_THEMES = {
  dark: syntaxTheme("dark"),
  light: syntaxTheme("light"),
};

type CodeLanguage =
  | "bash"
  | "batch"
  | "kusto"
  | "powershell"
  | "python"
  | "shell"
  | "splunk"
  | "sql"
  | "text"
  | "xml"
  | "yaml";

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
