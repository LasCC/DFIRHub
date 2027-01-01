import { codePalette } from "./highlightPalette";
import { SHIKI_THEMES } from "./highlightShared";
import { BLOCK_LINES, tokenNames } from "./scriptBlocks";
import { highlighterFor, highlightOnClient } from "./shikiClient";

const colors = new Map(
  Object.entries(codePalette.dark)
    .filter(([name]) => name !== "text")
    .map(([name, value]) => [value.toUpperCase(), tokenNames.indexOf(name)])
);
const keyword = tokenNames.indexOf("keyword");

interface HighlightRequest {
  code: string;
  language: string;
}

async function tokenize({ code, language }: HighlightRequest) {
  const { highlighter, lang } = await highlighterFor(language);
  // Scan the whole document once to preserve multiline syntax across blocks.
  const lines = highlighter.codeToTokensBase(code, {
    lang,
    theme: SHIKI_THEMES.dark,
  });
  const blocks = [];
  for (let i = 0; i < lines.length; i += BLOCK_LINES) {
    // Transfer only offsets and palette indexes. The original source stays
    // authoritative for rendering, browser find and clipboard operations.
    const ranges: number[] = [];
    for (const line of lines.slice(i, i + BLOCK_LINES)) {
      // The Batch grammar separates REM from the rest of the comment.
      const first = line[0]?.offset;
      if (first === undefined) {
        continue;
      }
      const prefix = language === "batch" ? "REM WARNING:" : "# WARNING:";
      let start = first;
      if (code.startsWith(prefix, first)) {
        start += prefix.length;
        ranges.push(first, start, keyword);
      }
      for (const { color, content, offset } of line) {
        const ink = colors.get(color?.toUpperCase() ?? "");
        const end = offset + content.length;
        if (ink !== undefined && end > start) {
          ranges.push(Math.max(start, offset), end, ink);
        }
      }
    }
    blocks.push(Uint32Array.from(ranges));
  }
  return blocks;
}

self.onmessage = async ({ data, ports }: MessageEvent<HighlightRequest>) => {
  // Converter panes share a worker and send a separate reply port per query.
  // Collection scripts use a dedicated worker so edits can cancel a long scan.
  const [reply] = ports;
  if (reply) {
    const html = await highlightOnClient(data.code, data.language).catch(
      () => ""
    );
    reply.postMessage(html, []);
    reply.close();
    return;
  }
  const blocks = await tokenize(data).catch(() => []);
  self.postMessage(blocks, { transfer: blocks.map((block) => block.buffer) });
};
