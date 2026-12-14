export interface SourceReference {
  url: string;
  label?: string;
}

const URL_PATTERN = /https?:\/\/[^\s<>\]"]+/giu;
const LABEL_SEPARATOR_PATTERN = /\s*(?:-|:|\()\s*$/u;
const DESCRIPTION_PREFIX = /^\s*(?:-|:)\s*/u;
const MOVED_URLS = new Map([
  [
    "https://support.anydesk.com/Trace_Files",
    "https://support.anydesk.com/docs/what-are-trace-files",
  ],
]);

export function parseReferenceLine(text: string): SourceReference[] {
  const matches = [...text.matchAll(URL_PATTERN)];
  return matches.map((match, index) => {
    let url = match[0];
    const before = text.slice(0, match.index);
    if (before.endsWith("'") && url.endsWith("'")) {
      url = url.slice(0, -1);
    }
    if (url.endsWith(")") && url.split(")").length > url.split("(").length) {
      url = url.slice(0, -1);
    }
    url = MOVED_URLS.get(url) ?? url;
    const prefix =
      index === 0 ? before.replace(LABEL_SEPARATOR_PATTERN, "").trim() : "";
    const suffix =
      matches.length === 1 && !before.trim()
        ? text
            .slice(match.index + match[0].length)
            .replace(DESCRIPTION_PREFIX, "")
            .trim()
        : "";
    const label = prefix || suffix;
    return label ? { label, url } : { url };
  });
}

export function uniqueReferences(
  references: SourceReference[]
): SourceReference[] {
  const byUrl = new Map<string, SourceReference>();
  for (const reference of references) {
    const known = byUrl.get(reference.url);
    if (known) {
      known.label ??= reference.label;
    } else {
      byUrl.set(reference.url, { ...reference });
    }
  }
  return [...byUrl.values()];
}

interface ReferenceLink {
  url: string;
  host: string;
  detail: string;
}

const WWW_PREFIX = /^www\./u;
const ROOT_PATH = /^\/$/u;

export function parseReferenceLink(
  url: string,
  label?: string | null
): ReferenceLink {
  try {
    const parsed = new URL(url);
    return {
      detail:
        label ?? `${parsed.pathname}${parsed.search}`.replace(ROOT_PATH, ""),
      host: parsed.hostname.replace(WWW_PREFIX, ""),
      url,
    };
  } catch {
    return { detail: label ?? "", host: url, url };
  }
}
