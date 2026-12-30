import type { Reference } from "@/lib/dashboard";
import { referenceQuery } from "@/lib/referenceQuery";
import { isSearchHitKind } from "@/lib/references";
import { matchLocation } from "@/lib/windowsPath";

export const PAGE_SIZE = 50;

// The initial rows support previews, copying and bookmarks. Only searches
// need the full set of aliases and alternate paths.
export function firstPage(rows: Reference[]) {
  if (rows.length <= PAGE_SIZE) {
    return rows;
  }
  return rows
    .slice(0, PAGE_SIZE)
    .map(({ keywords, otherPaths, ...row }) => row);
}

const columns = ["name", "category", "kind", "location"] as const;
export type SortColumn = (typeof columns)[number];
export type Sort = SortColumn | `-${SortColumn}` | "";
export interface DirectoryQuery {
  activity: string;
  q: string;
  type: Reference["kind"] | "";
  sort: Sort;
  page: number;
}
export const initialQuery: DirectoryQuery = {
  activity: "",
  q: "",
  type: "",
  sort: "",
  page: 1,
};

// A local list or an activity can be complete even when the public library
// isn't. Never filter a partial list or treat a missing row as a deleted save.
export function needsDirectory(
  first: Reference[],
  query: DirectoryQuery,
  urls?: string[]
) {
  if (urls) {
    return (
      (urls.length > 0 && !!query.q.trim()) ||
      urls.some((url) => !first.some((row) => row.url === url))
    );
  }
  return !!(query.q.trim() || query.type || query.sort || query.page > 1);
}

export function parseQuery(params: URLSearchParams): DirectoryQuery {
  const type = params.get("type");
  const sort = params.get("sort");
  const page = Number(params.get("page"));
  return {
    activity: params.get("activity") ?? "",
    q: params.get("q") ?? "",
    type: isSearchHitKind(type) ? type : "",
    sort: columns.some((column) => sort === column || sort === `-${column}`)
      ? (sort as Sort)
      : "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function updateDirectoryUrl(query: DirectoryQuery) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(query)) {
    if (value && !(key === "page" && value === 1)) {
      url.searchParams.set(key, String(value));
    } else {
      url.searchParams.delete(key);
    }
  }
  history.replaceState(history.state, "", url);
}

const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

export function filterDirectory(rows: Reference[], query: DirectoryQuery) {
  const { needle, terms, eventId } = referenceQuery(query.q);
  const hits: (Reference & { pathFilter?: string })[] = [];
  for (const row of rows) {
    if (query.type && row.kind !== query.type) {
      continue;
    }
    if (
      eventId &&
      (row.kind !== "EventLog" || !row.name.startsWith(`${eventId} `))
    ) {
      continue;
    }
    if (!needle) {
      hits.push(row);
      continue;
    }
    if (row.kind === "Artifact") {
      const match = matchLocation(
        row.name,
        query.q,
        row.location,
        row.otherPaths
      );
      if (match) {
        hits.push({ ...row, ...match });
        continue;
      }
    }
    const search = [
      row.name,
      row.kind === "EventLog" ? "Event ID" : row.kind,
      row.category,
      row.location,
      row.description,
      row.keywords,
    ]
      .join(" ")
      .toLowerCase();
    if (terms.every((term) => search.includes(term))) {
      hits.push(row);
    }
  }
  const { sort } = query;
  if (sort) {
    const descending = sort.startsWith("-");
    const key = (descending ? sort.slice(1) : sort) as SortColumn;
    hits.sort(
      (a, b) => (descending ? -1 : 1) * collator.compare(a[key], b[key])
    );
  } else if (needle) {
    const score = ({ name, kind }: Reference) => {
      const title = name.toLowerCase();
      if (
        title === needle ||
        (kind === "EventLog" && title.startsWith(`${needle} `))
      ) {
        return 0;
      }
      if (title.startsWith(needle)) {
        return 1;
      }
      return title.includes(needle) ? 2 : 3;
    };
    hits.sort((a, b) => score(a) - score(b));
  }
  return hits;
}
