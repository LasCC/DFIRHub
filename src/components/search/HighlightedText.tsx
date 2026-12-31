import type { ReactNode } from "react";

import { splitByQueryTerms } from "./querySegments";

interface HighlightedTextProps {
  query: string;
  text: string;
  wrapPath?: boolean;
}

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
