import type { HomeSearchItem } from "@/lib/homeSearch";
import { matchLocation } from "@/lib/windowsPath";

import type {
  CategoryCounts,
  SearchHit,
  SearchOutcome,
  SearchRequest,
} from "./pagefindClient";

const INDEX_URL = "/home-search.json";

let indexPromise: Promise<HomeSearchItem[] | null> | null = null;

// Built at build time by src/pages/home-search.json.ts. Fetched once, on the
// first focus, so the page HTML stays small.
export function loadLookupIndex(): Promise<HomeSearchItem[] | null> {
  indexPromise ??= fetch(INDEX_URL)
    .then((response) => {
      if (!response.ok) {
        throw new Error("Search index unavailable");
      }
      return response.json();
    })
    .catch(() => {
      indexPromise = null;
      return null;
    });
  return indexPromise;
}

export function lookupKind({ k }: HomeSearchItem) {
  return k === "Event" ? "EventLog" : k;
}

/** Lower is better. Infinity means no match. */
function scoreItem(item: HomeSearchItem, needle: string): number {
  const name = item.n.toLowerCase();
  if (item.k === "Event" && name.startsWith(`${needle} `)) {
    return 0;
  }
  if (name.startsWith(needle)) {
    return 1;
  }
  if (name.includes(` ${needle}`) || name.includes(`(${needle}`)) {
    return 2;
  }
  if (name.includes(needle)) {
    return 3;
  }
  if (item.w.toLowerCase().includes(needle)) {
    return 4;
  }
  // Evidence keywords precede secondary fields in the search text. Prefer
  // them when a native record and a cloud export share a field name.
  const offset = item.t.toLowerCase().indexOf(needle);
  return offset === -1 ? Number.POSITIVE_INFINITY : 5 + offset;
}

export function searchLookupIndex(
  index: HomeSearchItem[],
  query: string
): (HomeSearchItem & { pathFilter?: string })[] {
  const needle = query.trim().toLowerCase();
  return index
    .map((item) => {
      const match =
        item.k === "Artifact" &&
        matchLocation(item.n, query, item.w, item.paths);
      return match
        ? {
            item: { ...item, w: match.location, pathFilter: match.pathFilter },
            score: 4,
          }
        : { item, score: scoreItem(item, needle) };
    })
    .filter(({ score }) => Number.isFinite(score))
    .toSorted(
      (left, right) =>
        left.score - right.score || left.item.n.localeCompare(right.item.n)
    )
    .map(({ item }) => item);
}

// Astro dev doesn't run Pagefind. Reuse landing results and count the full
// set before applying the palette's source or category filter.
export function searchDevIndex(
  index: HomeSearchItem[],
  { category, kind, limit, query }: SearchRequest
): SearchOutcome {
  const categoryCounts: CategoryCounts = {};
  const kindCounts: CategoryCounts = {};
  const hits: SearchHit[] = [];
  let total = 0;
  for (const item of searchLookupIndex(index, query)) {
    const source = lookupKind(item);
    const group = item.detail?.category ?? "";
    categoryCounts[group] = (categoryCounts[group] ?? 0) + 1;
    kindCounts[source] = (kindCounts[source] ?? 0) + 1;
    if (kind ? source !== kind : category && group !== category) {
      continue;
    }
    total += 1;
    if (hits.length < limit) {
      hits.push({
        category: group,
        description: item.detail?.description,
        excerpt: "",
        id: item.h,
        kind: source,
        location: item.w,
        pathFilter: item.pathFilter,
        pathCount: item.detail?.pathCount ?? 0,
        title:
          source === "EventLog"
            ? item.n.replace(/^(?<id>\d+) /u, "Event ID $<id>: ")
            : item.n,
        url: item.h,
      });
    }
  }
  return { categoryCounts, kindCounts, hits, total };
}
