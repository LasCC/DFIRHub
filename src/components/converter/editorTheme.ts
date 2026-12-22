import type { Monaco } from "@monaco-editor/react";

import { codePalette } from "@/lib/highlightPalette";

export function registerEditorThemes(monaco: Monaco) {
  for (const [mode, ink] of Object.entries(codePalette)) {
    const dark = mode === "dark";
    const token = (name: string, color: string) => ({
      token: name,
      foreground: color.slice(1),
    });
    monaco.editor.defineTheme(`dfirhub-${mode}`, {
      base: dark ? "vs-dark" : "vs",
      inherit: true,
      colors: {
        "editor.background": ink.background,
        "editor.foreground": ink.text,
        "editorGutter.background": ink.background,
        "editor.lineHighlightBackground": dark ? "#201e1e" : "#f2eeea",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": ink.selection,
        "editor.inactiveSelectionBackground": ink.selection,
        "editor.selectionHighlightBackground": `${ink.keyword}18`,
        "editorCursor.foreground": ink.keyword,
        "editorLineNumber.foreground": ink.comment,
        "editorLineNumber.activeForeground": ink.keyword,
        "editorIndentGuide.background1": `${ink.comment}33`,
        "editorIndentGuide.activeBackground1": `${ink.command}80`,
        "editorError.foreground": ink.error,
        "editorWarning.foreground": ink.keyword,
        "editorInfo.foreground": ink.variable,
        "scrollbar.shadow": "#00000000",
        "scrollbarSlider.background": `${ink.comment}45`,
        "scrollbarSlider.hoverBackground": `${ink.comment}65`,
        "scrollbarSlider.activeBackground": `${ink.comment}90`,
      },
      // Monaco's YAML grammar names mapping keys "type" and separators
      // "operators". Keep their roles aligned with the Shiki YAML theme.
      rules: [
        token("", ink.text),
        token("type", ink.command),
        token("operators", ink.keyword),
        token("keyword", ink.constant),
        token("number", ink.constant),
        token("comment", ink.comment),
        token("delimiter", ink.punctuation),
        // The built-in light theme assigns YAML its own string color.
        token("string.yaml", ink.string),
        token("string.escape", ink.variable),
        token("string.escape.invalid", ink.error),
        token("string.invalid", ink.error),
        token("tag", ink.variable),
        token("namespace", ink.variable),
        token("meta", ink.variable),
      ],
    });
  }
}
