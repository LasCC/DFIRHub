import { describe, expect, it } from "vitest";

import { highlightCodeToHtml, tokenStyles } from "../highlight";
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
    const client = (
      await highlightOnClient(source, "powershell")
    ).toLowerCase();
    for (const token of ["command", "variable", "string"] as const) {
      expect(html).toContain(`class="tok-${token}"`);
      const colors = `--shiki-dark:${codePalette.dark[token]};--shiki-light:${codePalette.light[token]}`;
      expect(tokenStyles).toContain(`.tok-${token}{${colors}}`);
      expect(client).toContain(colors);
    }
  });

  it.each(["unknown", "constructor", "toString", "__proto__"])(
    "renders unregistered language %s as plain text in the browser",
    async (language) => {
      const source = 'echo "<sample>"';
      expect(await highlightOnClient(source, language)).toBe(
        await highlightOnClient(source, "text")
      );
    }
  );

  it("has one keyboard scroll target and escapes XML content", async () => {
    const xml = "<Event><Data>test</Data></Event>";
    const nested = await highlightCodeToHtml(xml, "xml", true);
    expect(nested).not.toContain("tabindex");
    expect(nested).not.toContain("<Event>");
    expect(nested).toContain("test");
    expect(await highlightCodeToHtml(xml, "xml")).toContain('tabindex="0"');
  });

  it("colors the expression inside a quoted ripgrep argument and escapes inline fragments", async () => {
    const query = String.raw`rg --no-config --crlf -n -e '/id/[a-z]{6}\.sql$' events.log`;
    const html = await highlightCodeToHtml(query, "ripgrep");
    for (const token of ["command", "constant", "string", "keyword"]) {
      expect(html).toContain(`class="tok-${token}"`);
    }
    expect(html).toContain('class="tok-keyword">{6}</span>');
    const sql = await highlightCodeToHtml("SELECT 1 FROM records", "sql");
    expect(sql).toContain('class="tok-keyword">SELECT</span>');
    const inline = await highlightCodeToHtml(
      "echo <sample>",
      "bash",
      false,
      undefined,
      "inline"
    );
    expect(inline).toContain('class="tok-command">echo</span>');
    expect(inline).not.toContain("<pre");
    expect(inline).not.toContain("<sample>");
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
