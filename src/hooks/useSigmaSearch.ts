import { useEffect, useMemo, useState } from "react";

import { createSearchTracker, trackSearchUnavailable } from "../lib/analytics";
import type { SigmaIndex } from "../lib/sigma/sigma-search";
import { loadSigmaIndex } from "../lib/sigma/sigma-search";

const ALL_RULES = { level: "", product: "" };

export function useSigmaSearch(enabled: boolean) {
  const tracking = useMemo(() => createSearchTracker("sigmahq"), []);
  const [filters, setFilters] = useState(ALL_RULES);
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<SigmaIndex | "failed" | null>(null);
  const index = loaded === "failed" ? null : loaded;
  const searchTerm = query.trim();

  useEffect(() => {
    if (!enabled || loaded !== null) {
      return;
    }
    let cancelled = false;
    async function load() {
      const result = await loadSigmaIndex().catch(() => "failed" as const);
      if (!cancelled) {
        if (result === "failed") {
          trackSearchUnavailable("sigmahq");
        }
        setLoaded(result);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [enabled, loaded]);

  const { results, total } = useMemo(
    () => index?.search(searchTerm, filters) ?? { results: [], total: 0 },
    [index, searchTerm, filters]
  );

  useEffect(() => {
    if (enabled && index && searchTerm) {
      tracking.schedule(searchTerm, total);
    }
    return tracking.cancel;
  }, [enabled, index, searchTerm, total, tracking]);

  return {
    filters,
    setFilters,
    total,
    flushSearch: tracking.flush,
    query,
    setQuery,
    results,
    index,
    hasQuery: Boolean(searchTerm),
    failed: loaded === "failed",
    retry: () => setLoaded(null),
  };
}
