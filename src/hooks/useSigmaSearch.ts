import { useEffect, useMemo, useState } from "react";

import type { SigmaIndex } from "../lib/sigma/sigma-search";
import { loadSigmaIndex } from "../lib/sigma/sigma-search";

export function useSigmaSearch(enabled: boolean) {
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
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
        setLoaded(result);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [enabled, loaded]);

  useEffect(() => {
    if (!enabled || !index || !searchTerm) {
      return;
    }
    const timer = setTimeout(() => setTerm(searchTerm), 150);
    return () => clearTimeout(timer);
  }, [enabled, searchTerm, index]);

  const pending = Boolean(index && searchTerm && searchTerm !== term);
  const results = useMemo(
    () => (index && searchTerm && !pending ? index.search(searchTerm) : []),
    [index, searchTerm, pending]
  );

  return {
    query,
    setQuery,
    results,
    index,
    pending,
    hasQuery: Boolean(searchTerm),
    failed: loaded === "failed",
    retry: () => setLoaded(null),
  };
}
