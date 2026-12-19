import { useCallback, useState } from "react";

import { isSearchHitKind } from "./searchResult";
import type { SearchSummary } from "./searchResult";

const STORAGE_KEY = "dfirhub-recent-artifacts";
const VISIT_PREFIX = `${STORAGE_KEY}:`;
const MAX_RECENT = 5;

const isRecentArtifact = (value: unknown): value is SearchSummary => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.url === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.category === "string" &&
    (candidate.kapeName === undefined ||
      typeof candidate.kapeName === "string") &&
    isSearchHitKind(candidate.kind)
  );
};

const parseStored = (raw: string | null): unknown => {
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
};

const visitKey = (order: number, url: string) =>
  `${VISIT_PREFIX}${String(order).padStart(16, "0")}:${url}`;

const visitOrder = (key: string) => {
  const order = Number(key.split(":")[1]);
  return Number.isSafeInteger(order) && order < Number.MAX_SAFE_INTEGER
    ? order
    : 0;
};

export function recentArtifacts(visit?: SearchSummary): SearchSummary[] {
  const recent = new Map<string, SearchSummary>();
  try {
    const storage = window.localStorage;
    const keys = Object.keys(storage)
      .filter((key) => key.startsWith(VISIT_PREFIX))
      .toSorted()
      .toReversed();

    // Tabs can select the same sequence number. The URL breaks ties and
    // keeps concurrent visits to different pages in separate records.
    if (visit) {
      const { category, kapeName, kind, title, url } = visit;
      const item = { category, kapeName, kind, title, url };
      const last = Math.max(MAX_RECENT, ...keys.map(visitOrder));
      const key = visitKey(last + 1, url);
      storage.setItem(key, JSON.stringify(item));
      recent.set(url, item);
    }

    for (const key of keys) {
      const item = parseStored(storage.getItem(key));
      if (
        recent.size < MAX_RECENT &&
        isRecentArtifact(item) &&
        visitKey(visitOrder(key), item.url) === key &&
        !recent.has(item.url)
      ) {
        recent.set(item.url, item);
      } else if (visit || recent.size === MAX_RECENT) {
        // Concurrent writes can leave extra records until the next read.
        storage.removeItem(key);
      }
    }

    // Migrate the original array on the first successful write.
    const legacy = storage.getItem(STORAGE_KEY);
    if (legacy !== null) {
      const items = parseStored(legacy);
      for (const item of Array.isArray(items) ? items : []) {
        if (recent.size === MAX_RECENT) {
          break;
        }
        if (isRecentArtifact(item) && !recent.has(item.url)) {
          recent.set(item.url, item);
          if (visit) {
            storage.setItem(
              visitKey(MAX_RECENT - recent.size, item.url),
              JSON.stringify(item)
            );
          }
        }
      }
      if (visit) {
        storage.removeItem(STORAGE_KEY);
      }
    }
  } catch {
    // Storage can be unavailable in private browsing.
  }
  return [...recent.values()];
}

const remember = (artifact: SearchSummary) => {
  recentArtifacts(artifact);
};

export function useRecentArtifacts() {
  const [recent, setRecent] = useState<SearchSummary[]>([]);

  const refresh = useCallback(() => {
    setRecent(recentArtifacts());
  }, []);

  return { recent, refresh, remember };
}
