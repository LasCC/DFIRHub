import { escapeRegExp } from "@/lib/escapeRegExp";
import { referenceQuery } from "@/lib/referenceQuery";

interface TextSegment {
  isMatch: boolean;
  offset: number;
  text: string;
}

const TERM_SEPARATORS = /[\s.\\/_-]+/u;

export function splitByQueryTerms(text: string, query: string): TextSegment[] {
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
}
