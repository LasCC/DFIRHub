import { describe, expect, it } from "vitest";

import { highlightCodeToHtml } from "../highlight";
import { codePalette } from "../highlightPalette";
import { highlightOnClient } from "../shikiClient";
import { getBackend } from "../sigma/backends";

function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

describe("code highlighting", () => {
  it("keeps every token readable on both the editor and its selection", () => {
    for (const { background, selection, ...tokens } of Object.values(
      codePalette
    )) {
      for (const surface of [background, selection]) {
        const bg = luminance(surface);
        for (const color of Object.values(tokens)) {
          const fg = luminance(color);
          const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
          expect(ratio, `${color} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("uses the same PowerShell colors at build time and in the browser", async () => {
    const source = 'Get-ChildItem -LiteralPath "$env:SystemRoot\\Prefetch"';
    const html = await highlightCodeToHtml(source, "powershell");
    expect(await highlightOnClient(source, "powershell")).toBe(html);
    for (const [mode, ink] of Object.entries(codePalette)) {
      for (const color of [ink.command, ink.variable, ink.string]) {
        expect(html.toLowerCase()).toContain(`--shiki-${mode}:${color}`);
      }
    }
  });

  it("highlights Splunk fields, operators, numbers and strings as SPL", async () => {
    const language = getBackend("splunk")?.highlightLanguage;
    expect(language).toBe("splunk");
    const query = 'EventID=4688 NewProcessName="*example.exe"';
    const html = await highlightOnClient(query, language ?? "text");
    expect(html).toContain(">EventID</span>");
    const { variable, keyword, constant, string } = codePalette.dark;
    for (const color of [variable, keyword, constant, string]) {
      expect(html.toLowerCase()).toContain(`--shiki-dark:${color}`);
    }
  });
});
