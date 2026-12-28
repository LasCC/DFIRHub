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
// Short display labels from YouTube oEmbed. Keep metadata local so the
// reference pages never have to contact a third party to render a link.
const VIDEO_LABELS = new Map([
  ["-0bYcD3_bBs", "ShimCache and AmCache enterprise-wide hunting"],
  ["0qSWfbti4yM", "Remote access artifacts in Windows"],
  ["1mwiShxREm8", "NTFS journal forensics"],
  ["Gkir-wGqG2c", "Recycle Bin forensics"],
  ["NnEOk5-Dstw", "RDP cache forensics"],
  ["OTea54BelTg", "Windows MACB timestamps"],
  ["TUR-L9AtzQE", "Windows event trace logs"],
  ["Uw8n4_o-ETM", "Windows SRUM forensics"],
  ["VYROU-ZwZX8", "Introduction to Windows forensics"],
  ["Xw536W7kbDQ", "Incident response event log analysis"],
  ["ZCj7cbWwUOs", "KAPE, EZ Tools and beyond"],
  ["_DqTBYeQ8yA", "AmCache investigation"],
  ["f4RAtR_3zcs", "Prefetch Deep Dive"],
  ["g1zYCvzhBS4", "Quick Win files · LNK files, part 1"],
  ["iTchBtRr6TA", "(Am)Cache rules everything around me"],
  ["l6-83WU95Sw", "Windows 8 SRUM forensics"],
  ["myzG11BP3Sk", "RDP event log forensics"],
  ["prEghfj3bPI", "Quick Win files · Prefetch, part 1"],
  ["qjeA1a5n0LQ", "Event log forensic goodness"],
  ["xW5UwDztkX4", "NTFS forensics and the Master File Table"],
]);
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
    const id =
      host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
    return VIDEO_LABELS.get(id ?? "") ?? "YouTube video";
  }
  const path = `${url.pathname}${url.search}`;
  if (path === "/") {
    return host;
  }
  if (url.search) {
    return url.searchParams.get("title")?.replaceAll("_", " ") || path;
  }
  const parts = url.pathname.split("/").filter(Boolean);
  let slug = parts.at(-1) ?? "";
  if (
    host === "sans.org" &&
    slug === "download" &&
    parts.at(-2) &&
    Number(parts.at(-2))
  ) {
    slug = parts.at(-3) ?? slug;
  }
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // A stray percent sign is part of the name.
  }
  const isPage = PAGE_EXTENSION.test(slug);
  slug = slug.replace(PAGE_EXTENSION, "");
  if (FILE_EXTENSION.test(slug)) {
    return slug;
  }
  const words = slug.replace(POST_ID, "").split(WORD_SEPARATOR).filter(Boolean);
  const readable =
    (isPage || words.length > 1) && words.some((word) => WORD.test(word));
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
