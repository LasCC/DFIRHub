import { escapeRegExp } from "@/lib/escapeRegExp";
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
  filters?: { category: string } | { kind: SearchHitKind };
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

const toHit = async (
  result: PagefindResult,
  query: string
): Promise<SearchHit> => {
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
  return {
    category: meta.category ?? "",
    description: meta.preview,
    excerpt: stripLeadingTitle(excerpt, title),
    id: result.id,
    kind: isSearchHitKind(meta.kind) ? meta.kind : "Artifact",
    location: match?.location ?? meta.location,
    pathFilter: match?.pathFilter,
    pathCount: Number(meta.paths) || 0,
    title,
    url: cleanUrl,
  };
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
  const filters = kind ? { kind } : category ? { category } : null;
  const response = await pagefind.debouncedSearch(
    query,
    filters ? { filters } : {},
    debounceTimeoutMs
  );
  if (!response) {
    return null;
  }
  const hits = await Promise.all(
    response.results.slice(0, limit).map((result) => toHit(result, query))
  );

  // Pagefind can rank a mention ahead of the reference itself. Promote
  // exact matches within the loaded page and retain all other rankings.
  const term = query.trim().toLowerCase();
  const event = term.startsWith("event id ") ? term : `event id ${term}`;
  const exact = (hit: SearchHit) => {
    const name = hit.title.trim().toLowerCase();
    return (
      name === term || (hit.kind === "EventLog" && name.startsWith(`${event}:`))
    );
  };
  hits.sort((a, b) => Number(exact(b)) - Number(exact(a)));

  return {
    categoryCounts: response.totalFilters?.category ?? {},
    kindCounts: response.totalFilters?.kind ?? {},
    hits,
    total: response.results.length,
  };
};
