import type { ThemedToken } from "shiki/core";

import { codePalette } from "./highlightPalette";

// Split only at line boundaries so long, wrapped commands still form one line.
// Each block keeps its original line endings, including Batch's CRLF.
const BLOCK_LINES = 32;

export function scriptBlocks(code: string) {
  const texts = [];
  const blockEnds = [];
  let start = 0;
  while (start < code.length) {
    let end = start;
    for (let line = 0; line < BLOCK_LINES; line++) {
      const newline = code.indexOf("\n", end);
      if (newline === -1) {
        end = code.length;
        break;
      }
      end = newline + 1;
    }
    texts.push(code.slice(start, end));
    blockEnds.push(end);
    start = end;
  }
  return { texts, blockEnds };
}

// DetailPage publishes matching light and dark CSS for these token names.
export const tokenNames = Object.keys(codePalette.dark);

// Use the original text boundaries even when Shiki emits empty token lines.
// Each block receives triples of local start, local end and palette index.
export function scriptTokenRanges(
  code: string,
  language: string,
  blockEnds: number[],
  lines: ThemedToken[][]
) {
  const colors = new Map(
    Object.entries(codePalette.dark)
      .filter(([name]) => name !== "text")
      .map(([name, value]) => [value.toUpperCase(), tokenNames.indexOf(name)])
  );
  const keyword = tokenNames.indexOf("keyword");
  const prefix = language === "batch" ? "REM WARNING:" : "# WARNING:";
  let lineIndex = 0;
  return blockEnds.map((blockEnd, index) => {
    const blockStart = blockEnds[index - 1] ?? 0;
    const ranges: number[] = [];
    for (; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      const first = line[0]?.offset;
      if (first === undefined) {
        continue;
      }
      if (first >= blockEnd) {
        break;
      }
      // The Batch grammar separates REM from the rest of the comment.
      let start = first;
      if (code.startsWith(prefix, first)) {
        start += prefix.length;
        ranges.push(first - blockStart, start - blockStart, keyword);
      }
      for (const { color, content, offset } of line) {
        const ink = colors.get(color?.toUpperCase() ?? "");
        const end = offset + content.length;
        if (ink !== undefined && end > start) {
          ranges.push(
            Math.max(start, offset) - blockStart,
            end - blockStart,
            ink
          );
        }
      }
    }
    return Uint32Array.from(ranges);
  });
}
