import { navigate } from "astro:transitions/client";
import { ArrowRight, Search as SearchIcon } from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { createSearchTracker, trackSearchUnavailable } from "@/lib/analytics";
import { referenceImage } from "@/lib/applicationIcons";
import type { HomeSearchItem } from "@/lib/homeSearch";
import { RESULT_KINDS } from "@/lib/references";
import { ARTIFACTS_PATH, SEARCH_QUERY_PARAM } from "@/lib/routes";
import { locationLink } from "@/lib/windowsPath";

import { HighlightedText } from "./HighlightedText";
import { lookupKind, loadLookupIndex, searchLookupIndex } from "./lookupIndex";

import "./palette.css";

const MAX_SUGGESTIONS = 8;

export const HomeSearch = () => {
  const tracking = useMemo(() => createSearchTracker("home"), []);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<HomeSearchItem[] | null>();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const needle = query.trim().toLowerCase();
  const matches = useMemo(
    () => (index && query.trim() ? searchLookupIndex(index, query) : []),
    [index, query]
  );
  const results = matches.slice(0, MAX_SUGGESTIONS);
  const showList = open && index !== undefined && needle.length > 0;

  // Keep the search field and the first few rows together above a phone keyboard.
  useEffect(() => {
    if (!showList) {
      return;
    }
    const viewport = window.visualViewport;
    const fitSuggestions = () => {
      const input = document.querySelector("#home-search");
      const list = document.querySelector("#home-search-results");
      if (!input || !list || input !== document.activeElement) {
        return;
      }
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const bounds = list.getBoundingClientRect();
      const delta = Math.min(
        input.getBoundingClientRect().top - top - 80,
        bounds.top + Math.min(bounds.height, 180) - bottom + 12
      );
      if (delta > 0) {
        window.scrollBy({ top: delta, behavior: "instant" });
      }
    };
    fitSuggestions();
    viewport?.addEventListener("resize", fitSuggestions);
    return () => viewport?.removeEventListener("resize", fitSuggestions);
  }, [showList]);

  useEffect(() => {
    if (index === null) {
      trackSearchUnavailable("home");
    }
  }, [index]);

  useEffect(() => {
    if (needle && index) {
      tracking.schedule(needle, matches.length);
    }
    return tracking.cancel;
  }, [needle, index, matches.length, tracking]);

  const openSearch = async () => {
    setOpen(true);
    if (!index) {
      setIndex(await loadLookupIndex());
    }
  };

  const handleChange = (value: string) => {
    setQuery(value);
    openSearch();
    setActiveIndex(-1);
  };

  // The server-rendered field may already contain text when React attaches.
  const readInitialField = useEffectEvent(() => {
    const input = field.current;
    if (input?.value) {
      setQuery(input.value);
      if (input === document.activeElement) {
        openSearch();
      }
    }
  });
  useEffect(() => readInitialField(), []);

  const openResult = (item: (typeof matches)[number]) => {
    tracking.select(item.h);
    navigate(locationLink(item.h, item.pathFilter));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      results.length > 0
    ) {
      event.preventDefault();
      setOpen(true);
      const next =
        event.key === "ArrowDown"
          ? (activeIndex + 1) % results.length
          : activeIndex > 0
            ? activeIndex - 1
            : results.length - 1;
      setActiveIndex(next);
      document
        .querySelector(`#home-search-option-${next}`)
        ?.scrollIntoView({ block: "nearest" });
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
        <div className="landing-query flex h-14 items-center gap-3 rounded-xl border border-overlay/20 bg-card px-3.5 sm:px-4">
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
            placeholder="Find artifacts, paths or IDs"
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
            onInput={(event) => handleChange(event.currentTarget.value)}
            onFocus={openSearch}
            onKeyDown={handleKeyDown}
            ref={field}
          />
          {results.length > 0 && needle ? (
            <button
              type="button"
              aria-label={`Open ${results[Math.max(activeIndex, 0)].n}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => openResult(results[Math.max(activeIndex, 0)])}
              className="focus-ring grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground hover:brightness-110"
            >
              <ArrowRight aria-hidden="true" size={16} />
            </button>
          ) : (
            <kbd className="kbd max-sm:hidden!" aria-hidden="true">
              /
            </kbd>
          )}
        </div>

        {showList && (
          <div
            id="home-search-results"
            className="absolute right-0 left-0 top-full z-50 mt-2 overflow-hidden rounded-xl"
          >
            {index === null ? (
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
                className="scrollbar-thin max-h-[min(45dvh,24rem)] overflow-y-auto overscroll-contain scroll-py-1.5 p-1.5"
                id="home-search-options"
                // A native select cannot contain navigable suggestions with file paths.
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="listbox"
              >
                {results.map((item, position) => (
                  <a
                    aria-selected={position === activeIndex}
                    key={item.h}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-lg px-2.5 py-2"
                    href={locationLink(item.h, item.pathFilter)}
                    id={`home-search-option-${position}`}
                    onClick={() => tracking.select(item.h)}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(position)}
                    tabIndex={-1}
                    // Keep the link usable with the browser's open-in-new-tab action.
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                    role="option"
                  >
                    <img
                      alt=""
                      width="28"
                      height="28"
                      className="row-span-2 size-7 object-contain"
                      src={referenceImage(
                        item.h,
                        RESULT_KINDS[lookupKind(item)].nav,
                        item.detail?.category
                      )}
                    />
                    <span
                      className="truncate text-sm font-medium text-foreground"
                      title={item.n}
                    >
                      <HighlightedText query={needle} text={item.n} />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {item.k}
                    </span>
                    {item.w && (
                      <span
                        className="col-span-2 mt-0.5 truncate font-mono font-normal text-xs text-muted-foreground"
                        title={item.w}
                      >
                        <HighlightedText query={needle} text={item.w} />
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
