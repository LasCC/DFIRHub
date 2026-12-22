import { useCallback, useRef, useState } from "react";

import { loadLookupIndex, searchDevIndex } from "./lookupIndex";
import { loadPagefind, runPagefindSearch } from "./pagefindClient";
import type { SearchOutcome } from "./pagefindClient";
import type { SearchHitKind } from "./searchResult";

export type SearchStatus = "idle" | "loading" | "ready" | "unavailable";

interface SearchState extends SearchOutcome {
  query: string;
  category: string | null;
  kind: SearchHitKind | null;
  status: SearchStatus;
}

const MAX_HITS = 10;
const DEBOUNCE_MS = 120;

const EMPTY_STATE: SearchState = {
  query: "",
  category: null,
  categoryCounts: {},
  kind: null,
  kindCounts: {},
  hits: [],
  status: "idle",
  total: 0,
};

export function usePagefindSearch() {
  const [state, setState] = useState<SearchState>(EMPTY_STATE);
  const latestRequestRef = useRef(0);

  const reset = useCallback(() => {
    latestRequestRef.current += 1;
    setState(EMPTY_STATE);
  }, []);

  const search = useCallback(
    async (
      query: string,
      category: string | null,
      kind: SearchHitKind | null
    ): Promise<SearchOutcome | null> => {
      latestRequestRef.current += 1;
      const requestId = latestRequestRef.current;
      const isStale = () => requestId !== latestRequestRef.current;

      const request = { query, category, kind };
      const trimmedQuery = query.trim();
      if (!trimmedQuery) {
        setState({ ...EMPTY_STATE, ...request });
        return null;
      }

      // Keep the list in place while Pagefind debounces the next keystroke.
      setState((previous) => ({
        ...previous,
        ...request,
        categoryCounts:
          previous.query.trim() === trimmedQuery ? previous.categoryCounts : {},
        kindCounts:
          previous.query.trim() === trimmedQuery ? previous.kindCounts : {},
        status: "loading",
      }));
      try {
        const options = {
          category,
          kind,
          debounceTimeoutMs: DEBOUNCE_MS,
          limit: MAX_HITS,
          query: trimmedQuery,
        };
        let outcome: SearchOutcome | null;
        if (import.meta.env.DEV) {
          const index = await loadLookupIndex();
          outcome = index && !isStale() ? searchDevIndex(index, options) : null;
        } else {
          const pagefind = await loadPagefind();
          outcome =
            pagefind && !isStale()
              ? await runPagefindSearch(pagefind, options)
              : null;
        }
        if (isStale()) {
          return null;
        }
        if (!outcome) {
          setState({ ...EMPTY_STATE, ...request, status: "unavailable" });
          return null;
        }

        setState({ ...outcome, ...request, status: "ready" });
        return outcome;
      } catch (error) {
        console.error("Search error:", error);
        if (!isStale()) {
          setState({ ...EMPTY_STATE, ...request, status: "unavailable" });
        }
        return null;
      }
    },
    []
  );

  return { ...state, reset, search };
}
