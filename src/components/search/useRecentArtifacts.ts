import { useCallback, useState } from "react";

import { isSearchHitKind } from "./searchResult";
import type { SearchSummary } from "./searchResult";

const STORAGE_KEY = "dfirhub-recent-artifacts";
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

const readRecentArtifacts = (): SearchSummary[] => {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "[]"
    );
    return Array.isArray(stored)
      ? stored.filter(isRecentArtifact).slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
};

const writeRecentArtifacts = (artifacts: SearchSummary[]): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(artifacts));
  } catch {
    // Storage can be unavailable in private browsing.
  }
};

export function useRecentArtifacts() {
  const [recent, setRecent] = useState<SearchSummary[]>([]);

  const refresh = useCallback(() => {
    setRecent(readRecentArtifacts());
  }, []);

  const remember = useCallback((artifact: SearchSummary) => {
    const { category, kapeName, kind, title, url } = artifact;
    const next = [
      { category, kapeName, kind, title, url },
      ...readRecentArtifacts().filter((item) => item.url !== url),
    ].slice(0, MAX_RECENT);
    writeRecentArtifacts(next);
  }, []);

  return { recent, refresh, remember };
}
