import { codePalette } from "./highlightPalette";

// Split only at line boundaries so long, wrapped commands still form one line.
// Each block keeps its original line endings, including Batch's CRLF.
export const BLOCK_LINES = 32;

export function scriptBlocks(code: string) {
  const blocks = [];
  let start = 0;
  let line = 0;
  for (let i = 0; i < code.length; i++) {
    if (
      (code[i] === "\n" && ++line % BLOCK_LINES === 0) ||
      i === code.length - 1
    ) {
      blocks.push({
        firstLine: blocks.length * BLOCK_LINES,
        start,
        text: code.slice(start, i + 1),
      });
      start = i + 1;
    }
  }
  return blocks;
}

// DetailPage publishes matching light and dark CSS for these token names.
export const tokenNames = Object.keys(codePalette.dark);
