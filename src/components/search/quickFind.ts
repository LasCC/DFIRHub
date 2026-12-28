import type { SearchHitKind, SearchSummary } from "@/lib/references";

const parts = new Map<string, Promise<SearchSummary[]>>();

function loadPart(group: string) {
  let request = parts.get(group);
  if (!request) {
    request = fetch(`/quick-find/${group}.json`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Reference index unavailable");
        }
        return response.json();
      })
      .catch(() => {
        parts.delete(group);
        return [];
      });
    parts.set(group, request);
  }
  return request;
}

export interface QuickFindIndex {
  suggested: SearchSummary[];
  index: Map<string, SearchSummary>;
}

export async function loadQuickFind(
  bookmarks: string[],
  publish: (data: QuickFindIndex) => void
) {
  const suggested = await loadPart("suggestions");
  const index = new Map(suggested.map((item) => [item.url, item]));
  // Keep suggestions usable while a larger catalog resolves saved entries.
  publish({ suggested, index });
  const missing = bookmarks.filter((url) => !index.has(url));
  if (!missing.length) {
    return;
  }
  const sources = new Set(missing.map((url) => url.split("/")[1]));
  const extras = await Promise.all([...sources].map(loadPart));
  const resolved = new Map(index);
  for (const item of extras.flat()) {
    resolved.set(item.url, item);
  }
  publish({ suggested, index: resolved });
}

export function quickFindGroups(
  data: QuickFindIndex | undefined,
  kind: SearchHitKind | null,
  recent: SearchSummary[],
  bookmarks: string[]
) {
  const inScope = (item: SearchSummary) => !kind || item.kind === kind;
  const pinned = new Set(bookmarks);
  const visits = recent.filter(inScope);
  const visited = new Set(visits.map((item) => item.url));
  const history = visits.filter((item) => !pinned.has(item.url));
  const saved = [
    ...visits.filter((item) => pinned.has(item.url)),
    ...[...pinned]
      .filter((url) => !visited.has(url))
      .map((url) => data?.index.get(url))
      .filter((item) => item !== undefined)
      .filter(inScope)
      .toSorted((a, b) => a.title.localeCompare(b.title)),
  ];
  const available = (data?.suggested ?? []).filter(
    (item) => inScope(item) && !visited.has(item.url) && !pinned.has(item.url)
  );
  // Mix sources in All. If a first pick was visited, use that library's next pick.
  const suggested = kind
    ? available.slice(0, 6)
    : [...Map.groupBy(available, (item) => item.kind).values()].map(
        (items) => items[0]
      );

  // A small library can be entirely saved or visited. Fill its remaining
  // space from those groups instead of showing an artificially short list.
  const limit = kind && data ? Math.max(2, 6 - suggested.length) : 2;
  return [
    { label: "Recent", items: history.slice(0, limit) },
    { label: "Saved", items: saved.slice(0, limit) },
    { label: "Suggested", items: suggested },
  ].filter((group) => group.items.length > 0);
}
