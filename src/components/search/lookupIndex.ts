import type { HomeSearchItem } from "@/lib/homeSearch";
import { referenceQuery } from "@/lib/referenceQuery";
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
function scoreItem(
  item: HomeSearchItem,
  { needle, terms, eventId }: ReturnType<typeof referenceQuery>
): number {
  const name = item.n.toLowerCase();
  if (eventId && (item.k !== "Event" || !name.startsWith(`${eventId} `))) {
    return Number.POSITIVE_INFINITY;
  }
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
    // Several services can use the same file. A path such as
    // /var/log/nginx/access.log is a closer fit to "Nginx access logs"
    // than to a general web or request correlation guide.
    if (item.k === "Linux" && needle.startsWith("/")) {
      const clues = needle.split(/[/.]/u).filter((part) => part.length >= 4);
      if (clues.length && clues.every((part) => name.includes(part))) {
        return 3.5;
      }
    }
    return 4;
  }
  // Evidence keywords precede secondary fields in the search text. Prefer
  // them when a native record and a cloud export share a field name.
  const text = item.t.toLowerCase();
  const offset = text.indexOf(needle);
  if (offset !== -1) {
    return 5 + offset / (offset + 1);
  }
  if (terms.length > 1) {
    // Channel and alias together can be more specific than the provider's
    // title (e.g. "failed login Windows" versus a SQL Server login event).
    if (item.k === "Event" && terms.every((term) => text.includes(term))) {
      return 6;
    }
    const fields = `${name} ${item.w.toLowerCase()} ${text}`;
    if (terms.every((term) => fields.includes(term))) {
      // Prefer a title match over a passing mention in a field or path.
      const missing = terms.filter((term) => !name.includes(term)).length;
      return missing ? 6 + missing : 3.5;
    }
  }
  return Number.POSITIVE_INFINITY;
}

export function searchLookupIndex(
  index: HomeSearchItem[],
  query: string
): (HomeSearchItem & { pathFilter?: string })[] {
  const parsed = referenceQuery(query);
  return index
    .map((item) => {
      const match =
        !parsed.eventId &&
        item.k === "Artifact" &&
        matchLocation(item.n, query, item.w, item.paths);
      return match
        ? {
            item: { ...item, w: match.location, pathFilter: match.pathFilter },
            score: 4,
          }
        : { item, score: scoreItem(item, parsed) };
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
