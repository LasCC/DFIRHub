import { useEffect, useMemo, useState } from "react";

import { createSearchTracker, trackSearchUnavailable } from "../lib/analytics";
import type { SigmaIndex } from "../lib/sigma/sigma-search";
import { loadSigmaIndex, RESULT_LIMIT } from "../lib/sigma/sigma-search";

export function useSigmaSearch(enabled: boolean) {
  const tracking = useMemo(() => createSearchTracker("sigmahq"), []);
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

  const results = useMemo(
    () => (index && searchTerm ? index.search(searchTerm) : []),
    [index, searchTerm]
  );

  useEffect(() => {
    if (enabled && index && searchTerm) {
      tracking.schedule(
        searchTerm,
        results.length,
        results.length === RESULT_LIMIT
      );
    }
    return tracking.cancel;
  }, [enabled, index, searchTerm, results, tracking]);

  return {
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
