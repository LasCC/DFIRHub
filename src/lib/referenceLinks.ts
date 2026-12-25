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
  title: string;
}

const WWW_PREFIX = /^www\./u;
const PAGE_EXTENSION = /\.(?:html?|php|aspx?|pdf)$/iu;
const FILE_EXTENSION = /\.[a-z]\w{0,4}$/iu;
const POST_ID = /-(?=[a-f]*\d)[\da-f]{8,12}$/u;
const WORD_SEPARATOR = /[-_+\s]+/u;
const WORD = /^\p{L}{3,}$/u;
const VIDEO_HOST = /^(?:m\.)?youtube\.com$|^youtu\.be$/u;
const PART_NUMBER = /^i{2,3}$/u;
const NAMES = new Map(
  "AD AWS CSV DFIR DNS ETW EVTX IIS JSON KAPE LNK MFT MRU NTFS NTLM OAuth PDF PowerShell RDP SMB SQLite SRUM SSH UAC URL USB USN WMI Windows Linux"
    .split(" ")
    .map((name) => [name.toLowerCase(), name])
);

function titleFromWords(words: string[]): string {
  const title = words
    .map((word) =>
      PART_NUMBER.test(word) ? word.toUpperCase() : (NAMES.get(word) ?? word)
    )
    .join(" ");
  return `${title.charAt(0).toUpperCase()}${title.slice(1)}`;
}

// Most sources have no label, but the last part of an article URL usually
// repeats its title. Keep the plain path when it does not contain words.
function titleFromUrl(url: URL): string {
  const host = url.hostname.replace(WWW_PREFIX, "");
  if (VIDEO_HOST.test(host)) {
    return "YouTube video";
  }
  const path = `${url.pathname}${url.search}`;
  if (path === "/") {
    return host;
  }
  if (url.search) {
    return url.searchParams.get("title")?.replaceAll("_", " ") || path;
  }
  let slug = url.pathname.split("/").findLast(Boolean) ?? "";
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // A stray percent sign is part of the name.
  }
  slug = slug.replace(PAGE_EXTENSION, "");
  if (FILE_EXTENSION.test(slug)) {
    return slug;
  }
  const words = slug.replace(POST_ID, "").split(WORD_SEPARATOR).filter(Boolean);
  const readable = words.length > 1 && words.some((word) => WORD.test(word));
  return readable ? titleFromWords(words) : path;
}

export function parseReferenceLink(
  url: string,
  label?: string | null
): ReferenceLink {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname.replace(WWW_PREFIX, ""),
      title: label || titleFromUrl(parsed),
      url,
    };
  } catch {
    return { host: "", title: label || url, url };
  }
}
