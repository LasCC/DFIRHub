import { useCallback, useState } from "react";

import { isSearchHitKind } from "./searchResult";
import type { SearchSummary } from "./searchResult";

const STORAGE_KEY = "dfirhub-recent-artifacts";
const VISIT_PREFIX = `${STORAGE_KEY}:`;
const MAX_RECENT = 5;

export function clearRecentArtifacts(): boolean {
  try {
    const storage = window.localStorage;
    for (const key of Object.keys(storage)) {
      if (key === STORAGE_KEY || key.startsWith(VISIT_PREFIX)) {
        storage.removeItem(key);
      }
    }
    return true;
  } catch {
    return false;
  }
}

// Read and write only the fields used for display, navigation and copying.
// Older versions also stored command metadata.
const readSummary = (value: unknown): SearchSummary | null => {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { category, kind, location, title, url } = value as Record<
    string,
    unknown
  >;
  if (
    typeof url !== "string" ||
    typeof title !== "string" ||
    typeof category !== "string" ||
    (location !== undefined && typeof location !== "string") ||
    !isSearchHitKind(kind)
  ) {
    return null;
  }
  return { category, kind, location, title, url };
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

export function recentArtifacts(selection?: SearchSummary): SearchSummary[] {
  const recent = new Map<string, SearchSummary>();
  const visit = readSummary(selection);
  try {
    const storage = window.localStorage;
    const keys = Object.keys(storage)
      .filter((key) => key.startsWith(VISIT_PREFIX))
      .toSorted()
      .toReversed();

    // Tabs can select the same sequence number. The URL breaks ties and
    // keeps concurrent visits to different pages in separate records.
    if (visit) {
      const last = Math.max(MAX_RECENT, ...keys.map(visitOrder));
      const key = visitKey(last + 1, visit.url);
      storage.setItem(key, JSON.stringify(visit));
      recent.set(visit.url, visit);
    }

    for (const key of keys) {
      const item = readSummary(parseStored(storage.getItem(key)));
      if (
        recent.size < MAX_RECENT &&
        item &&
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
      for (const value of Array.isArray(items) ? items : []) {
        if (recent.size === MAX_RECENT) {
          break;
        }
        const item = readSummary(value);
        if (item && !recent.has(item.url)) {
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
