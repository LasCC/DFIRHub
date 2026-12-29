import type { ReactNode } from "react";

import { escapeRegExp } from "@/lib/escapeRegExp";
import { referenceQuery } from "@/lib/referenceQuery";

interface HighlightedTextProps {
  query: string;
  text: string;
  wrapPath?: boolean;
}

interface TextSegment {
  isMatch: boolean;
  offset: number;
  text: string;
}

const TERM_SEPARATORS = /[\s.\\/_-]+/u;
const PATH_PARTS = /[^/\\]+|[/\\]/gu;

// Keep directory names intact where possible without adding characters to
// text selected and copied from the inspector.
function pathParts(text: string) {
  return [...text.matchAll(PATH_PARTS)].map((part) =>
    part[0] === "/" || part[0] === "\\" ? (
      <span className="text-muted-foreground" key={part.index}>
        {part[0]}
        <wbr />
      </span>
    ) : (
      part[0]
    )
  );
}

const splitByQueryTerms = (text: string, query: string): TextSegment[] => {
  const terms = referenceQuery(query)
    .needle.split(TERM_SEPARATORS)
    .filter(Boolean)
    .map(escapeRegExp);
  if (terms.length === 0) {
    return [{ isMatch: false, offset: 0, text }];
  }

  const pattern = new RegExp(`(${terms.join("|")})`, "giu");
  const segments: TextSegment[] = [];
  let offset = 0;
  for (const [index, part] of text.split(pattern).entries()) {
    if (part) {
      segments.push({ isMatch: index % 2 === 1, offset, text: part });
    }
    offset += part.length;
  }
  return segments;
};

export function HighlightedText({
  query,
  text,
  wrapPath,
}: HighlightedTextProps): ReactNode {
  return splitByQueryTerms(text, query).map((segment) =>
    segment.isMatch ? (
      <mark
        className="bg-transparent font-semibold text-console-accent"
        key={segment.offset}
      >
        {segment.text}
      </mark>
    ) : (
      <span key={segment.offset}>
        {wrapPath ? pathParts(segment.text) : segment.text}
      </span>
    )
  );
}
