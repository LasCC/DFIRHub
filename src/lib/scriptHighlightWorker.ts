import { SHIKI_THEMES } from "./highlightShared";
import { scriptTokenRanges } from "./scriptBlocks";
import { highlighterFor, highlightOnClient } from "./shikiClient";

interface HighlightRequest {
  code: string;
  language: string;
  blockEnds?: number[];
}

async function tokenize({ code, language, blockEnds = [] }: HighlightRequest) {
  const { highlighter, lang } = await highlighterFor(language);
  // Scan the whole document once to preserve multiline syntax across blocks.
  const lines = highlighter.codeToTokensBase(code, {
    lang,
    theme: SHIKI_THEMES.dark,
  });
  return scriptTokenRanges(code, language, blockEnds, lines);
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
