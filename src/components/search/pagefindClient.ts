import { escapeRegExp } from "@/lib/escapeRegExp";
import { referenceQuery } from "@/lib/referenceQuery";
import { isSearchHitKind } from "@/lib/references";
import type { SearchHitKind, SearchSummary } from "@/lib/references";
import { stripHtmlExtension } from "@/lib/routes";
import { matchLocation } from "@/lib/windowsPath";

export type CategoryCounts = Record<string, number>;

export interface SearchOutcome {
  categoryCounts: CategoryCounts;
  kindCounts: CategoryCounts;
  hits: SearchHit[];
  total: number;
}

export interface SearchHit extends SearchSummary {
  excerpt: string;
  id: string;
  pathCount: number;
}

interface PagefindFragment {
  excerpt: string;
  meta: Record<string, string | undefined>;
  url: string;
}

interface PagefindResult {
  data: () => Promise<PagefindFragment>;
  id: string;
}

interface PagefindResponse {
  results: PagefindResult[];
  totalFilters?: { category?: CategoryCounts; kind?: CategoryCounts };
}

interface PagefindSearchOptions {
  filters?: { category?: string; kind?: SearchHitKind; eventId?: string };
}

interface PagefindApi {
  filters: () => Promise<unknown>;
  debouncedSearch: (
    query: string,
    options?: PagefindSearchOptions,
    debounceTimeoutMs?: number
  ) => Promise<PagefindResponse | null>;
}

const PAGEFIND_MODULE_URL = "/pagefind/pagefind.js";
const ARTIFACT_SLUG_PATTERN = /\/artifact\/(?<slug>[^/?#]+)/u;
const EVENT_TITLE_PREFIX = /^event id \d+:\s*/u;

const MARK_TAGS = "(?:</?mark>)*";

let pagefindPromise: Promise<PagefindApi | null> | null = null;

const importPagefind = async (): Promise<PagefindApi | null> => {
  try {
    const pagefind = (await import(
      /* @vite-ignore */ PAGEFIND_MODULE_URL
    )) as PagefindApi;
    if (typeof pagefind.debouncedSearch !== "function") {
      return null;
    }
    await pagefind.filters();
    return pagefind;
  } catch (error) {
    console.info("Pagefind not available:", error);
    return null;
  }
};

export const loadPagefind = (): Promise<PagefindApi | null> => {
  pagefindPromise ??= importPagefind().then((pagefind) => {
    if (!pagefind) {
      pagefindPromise = null;
    }
    return pagefind;
  });
  return pagefindPromise;
};

const getArtifactSlug = (url: string): string =>
  ARTIFACT_SLUG_PATTERN.exec(url)?.groups?.slug ?? url;

const stripLeadingTitle = (excerpt: string, title: string): string => {
  const titlePattern = [...title].map(escapeRegExp).join(MARK_TAGS);
  const leadingTitle = new RegExp(
    `^${MARK_TAGS}${titlePattern}${MARK_TAGS}\\.${MARK_TAGS}(?:\\s+|$)`,
    "iu"
  );
  let stripped = excerpt;
  while (leadingTitle.test(stripped)) {
    stripped = stripped.replace(leadingTitle, "");
  }
  return stripped;
};

// Promote references named by the query over incidental mentions. Keep
// Pagefind's relative ordering for everything else in the loaded page.
function priority(
  hit: SearchHit,
  aliases: string,
  { needle, eventId, terms }: ReturnType<typeof referenceQuery>
) {
  const name = hit.title.trim().toLowerCase();
  const event = `event id ${eventId ?? needle}:`;
  if (name === needle || (hit.kind === "EventLog" && name.startsWith(event))) {
    return 4;
  }
  if (
    aliases.includes(needle) ||
    (terms.length > 1 && `${hit.kind.toLowerCase()} ${name}`.startsWith(needle))
  ) {
    return 3;
  }
  if (terms.length < 2) {
    return 0;
  }
  // Some indexes append the provider title to the event aliases. Prefer a
  // match on the channel and analyst keywords alone, as the home lookup does.
  const eventTitle =
    hit.kind === "EventLog" && name.replace(EVENT_TITLE_PREFIX, "");
  const keywords =
    eventTitle && aliases.endsWith(` ${eventTitle}`)
      ? aliases.slice(0, -eventTitle.length)
      : aliases;
  if (terms.every((term) => keywords.includes(term))) {
    return 2;
  }
  if (eventTitle) {
    const fields = `${keywords} ${eventTitle}`;
    return terms.every((term) => fields.includes(term)) ? 1 : 0;
  }
  return 0;
}

const toHit = async (
  result: PagefindResult,
  query: string,
  parsed: ReturnType<typeof referenceQuery>
) => {
  const { excerpt, meta, url } = await result.data();
  const cleanUrl = stripHtmlExtension(url);
  const title = meta.title ?? getArtifactSlug(cleanUrl);
  const match =
    meta.kind === "Artifact" && meta.location
      ? matchLocation(
          title,
          query,
          meta.location,
          meta.alternates && decodeURIComponent(meta.alternates)
        )
      : undefined;
  const aliases = meta.aliases?.toLowerCase() ?? "";
  const hit: SearchHit = {
    category: meta.category ?? "",
    description: meta.preview,
    // Pagefind may include the hidden keyword list in its excerpt. Show the
    // path instead when the match comes from those search-only attributes.
    excerpt: parsed.terms.some((term) => aliases.includes(term))
      ? ""
      : stripLeadingTitle(excerpt, title),
    id: result.id,
    kind: isSearchHitKind(meta.kind) ? meta.kind : "Artifact",
    location: match?.location ?? meta.location,
    pathFilter: match?.pathFilter,
    pathCount: Number(meta.paths) || 0,
    title,
    url: cleanUrl,
  };
  return { hit, rank: priority(hit, aliases, parsed) };
};

export interface SearchRequest {
  category: string | null;
  kind?: SearchHitKind | null;
  debounceTimeoutMs: number;
  limit: number;
  query: string;
}

export const runPagefindSearch = async (
  pagefind: PagefindApi,
  { category, debounceTimeoutMs, kind, limit, query }: SearchRequest
): Promise<SearchOutcome | null> => {
  const parsed = referenceQuery(query);
  const { needle, eventId } = parsed;
  const scope = kind ? { kind } : category ? { category } : null;
  const filters = eventId ? { ...scope, eventId } : scope;
  const response = await pagefind.debouncedSearch(
    needle,
    filters ? { filters } : {},
    debounceTimeoutMs
  );
  if (!response) {
    return null;
  }
  const ranked = await Promise.all(
    response.results
      .slice(0, limit)
      .map((result) => toHit(result, query, parsed))
  );
  ranked.sort((a, b) => b.rank - a.rank);

  return {
    categoryCounts: response.totalFilters?.category ?? {},
    kindCounts: response.totalFilters?.kind ?? {},
    hits: ranked.map(({ hit }) => hit),
    total: response.results.length,
  };
};
