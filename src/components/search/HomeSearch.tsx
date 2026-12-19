import { navigate } from "astro:transitions/client";
import { Search as SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { createSearchTracker, trackSearchUnavailable } from "@/lib/analytics";
import type { HomeSearchItem } from "@/lib/homeSearch";
import { ARTIFACTS_PATH, SEARCH_QUERY_PARAM } from "@/lib/routes";
import { cn } from "@/lib/utils";

const MAX_SUGGESTIONS = 8;
const DEBOUNCE_MS = 80;
const INDEX_URL = "/home-search.json";

let indexPromise: Promise<HomeSearchItem[] | null> | null = null;

// Built at build time by src/pages/home-search.json.ts. Fetched once, on the
// first focus, so the page HTML stays small.
function loadIndex(): Promise<HomeSearchItem[] | null> {
  indexPromise ??= fetch(INDEX_URL)
    .then((response) => {
      if (!response.ok) {
        throw new Error("Search index unavailable");
      }
      return response.json();
    })
    .catch(() => {
      indexPromise = null;
      trackSearchUnavailable("home");
      return null;
    });
  return indexPromise;
}

/** Lower is better. Infinity means no match. */
function scoreItem(item: HomeSearchItem, needle: string): number {
  const name = item.n.toLowerCase();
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
    return 4;
  }
  if (item.t.toLowerCase().includes(needle)) {
    return 5;
  }
  return Number.POSITIVE_INFINITY;
}

function search(index: HomeSearchItem[], needle: string): HomeSearchItem[] {
  return index
    .map((item) => ({ item, score: scoreItem(item, needle) }))
    .filter(({ score }) => Number.isFinite(score))
    .toSorted(
      (left, right) =>
        left.score - right.score || left.item.n.localeCompare(right.item.n)
    )
    .map(({ item }) => item);
}

export const HomeSearch = () => {
  const tracking = useMemo(() => createSearchTracker("home"), []);
  const [query, setQuery] = useState("");
  const [request, setRequest] = useState(indexPromise);
  const [matches, setMatches] = useState<{
    needle: string;
    results: HomeSearchItem[] | null;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const needle = query.trim().toLowerCase();
  const current = matches?.needle === needle;
  const results = current ? (matches.results ?? []) : [];
  const showList = open && current && needle.length > 0;

  useEffect(() => {
    if (!needle || !request) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const index = await request;
      if (cancelled) {
        return;
      }
      if (!index) {
        setMatches({ needle, results: null });
        return;
      }
      const found = search(index, needle);
      setMatches({ needle, results: found.slice(0, MAX_SUGGESTIONS) });
      tracking.schedule(needle, found.length);
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      tracking.cancel();
    };
  }, [needle, request, tracking]);

  const openSearch = () => {
    setOpen(true);
    setRequest(loadIndex());
  };

  const handleChange = (value: string) => {
    setQuery(value);
    openSearch();
    setActiveIndex(-1);
  };

  const openResult = (item: HomeSearchItem) => {
    tracking.select(item.h);
    navigate(item.h);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index < results.length - 1 ? index + 1 : 0));
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index > 0 ? index - 1 : results.length - 1));
    } else if (event.key === "Enter" && showList && results.length > 0) {
      event.preventDefault();
      openResult(results[Math.max(activeIndex, 0)]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  const handleSubmit = () => {
    tracking.flush();
    setOpen(false);
  };

  return (
    <search className="relative">
      <form action={ARTIFACTS_PATH} method="get" onSubmit={handleSubmit}>
        <label htmlFor="home-search" className="sr-only">
          Search artifacts, registry keys and event IDs
        </label>
        <div className="flex h-14 items-center gap-3 rounded-xl border border-overlay/20 bg-card px-4 shadow-sm transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30 sm:h-15 sm:px-5">
          <SearchIcon
            aria-hidden="true"
            className="size-5 shrink-0 text-console-accent"
          />
          <input
            id="home-search"
            name={SEARCH_QUERY_PARAM}
            type="search"
            data-search-input
            autoComplete="off"
            spellCheck="false"
            placeholder="Find artifacts, keys, or event IDs"
            aria-activedescendant={
              showList && activeIndex >= 0
                ? `home-search-option-${activeIndex}`
                : undefined
            }
            aria-controls={
              showList && results.length ? "home-search-options" : undefined
            }
            aria-expanded={showList}
            aria-autocomplete="list"
            role="combobox"
            className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground max-sm:placeholder:text-sm"
            onBlur={() => setOpen(false)}
            onChange={(event) => handleChange(event.target.value)}
            onFocus={openSearch}
            onKeyDown={handleKeyDown}
            value={query}
          />
          <kbd className="kbd max-sm:hidden!" aria-hidden="true">
            /
          </kbd>
        </div>

        {showList && (
          <div
            id="home-search-results"
            className="glass-strong animate-slide-down absolute right-0 left-0 top-full z-50 mt-2 overflow-hidden rounded-xl"
          >
            {matches.results === null ? (
              <output className="block px-4 py-5 text-sm text-muted-foreground">
                Suggestions are unavailable. Press Enter to search artifacts.
              </output>
            ) : results.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted-foreground">
                Nothing matches “{query.trim()}”. Try a file name like amcache,
                a key like UserAssist, or an event ID like 4624.
              </p>
            ) : (
              <div
                aria-label="Search results"
                className="max-h-96 overflow-y-auto py-1.5"
                id="home-search-options"
                // A native select cannot contain navigable suggestions with file paths.
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="listbox"
              >
                {results.map((item, index) => (
                  <a
                    aria-selected={index === activeIndex}
                    key={item.h}
                    className={cn(
                      "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 px-4 py-2.5 transition-colors",
                      index === activeIndex && "bg-overlay/[0.06]"
                    )}
                    href={item.h}
                    id={`home-search-option-${index}`}
                    onClick={() => tracking.select(item.h)}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    // Keep the link usable with the browser's open-in-new-tab action.
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                    role="option"
                  >
                    <span className="truncate text-sm font-medium text-foreground">
                      {item.n}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.k}
                    </span>
                    {item.w && (
                      <span className="col-span-2 mt-0.5 truncate font-mono text-xs text-muted-foreground">
                        {item.w}
                      </span>
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </search>
  );
};
