import { navigate } from "astro:transitions/client";
import { ArrowRight, Search as SearchIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";

import {
  toggleBookmark,
  useLibraryState,
} from "@/components/layout/referenceActions";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandLoading,
  CommandSuggestions,
} from "@/components/ui/command";
import { useIsMac } from "@/hooks/useIsMac";
import { useSearchShortcut } from "@/hooks/useSearchShortcut";
import {
  createSearchTracker,
  trackCategoryFilterUsed,
  trackSearchUnavailable,
} from "@/lib/analytics";
import { announce } from "@/lib/announce";

import { CategoryFilter } from "./CategoryFilter";
import { CommandResults } from "./CommandResults";
import {
  pageIcons,
  PageInspector,
  ReferenceInspector,
} from "./ReferenceInspector";
import {
  BROWSE_ALL_VALUE,
  SUGGESTED_QUERIES,
  SUGGESTED_REFERENCES,
  getBrowseAction,
  matchingDestinations,
} from "./searchActions";
import { SearchFooter } from "./SearchFooter";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchHitKind, SearchSummary } from "./searchResult";
import { SearchResultItem } from "./SearchResultItem";
import { SearchSources } from "./SearchSources";
import { usePagefindSearch } from "./usePagefindSearch";
import { recentArtifacts } from "./useRecentArtifacts";

const SearchTrigger = (props: ComponentProps<"button">) => {
  const isMac = useIsMac();
  return (
    <button
      {...props}
      aria-keyshortcuts="Control+K Meta+K"
      aria-label="Open search dialog"
      className="focus-ring inline-flex size-9 items-center justify-center gap-2 rounded-lg text-muted-foreground text-sm transition-colors sm:h-[34px] sm:w-auto sm:border sm:bg-card sm:px-2.5"
      data-search-trigger
      type="button"
    >
      <SearchIcon aria-hidden="true" className="size-4" />
      <span className="hidden sm:inline">Search</span>
      <kbd
        aria-hidden="true"
        className="kbd ml-1 gap-1 max-sm:hidden!"
        data-shortcut={isMac ? "⌘ K" : "Ctrl K"}
      />
    </button>
  );
};

export const Search = ({ currentPath }: { currentPath: string }) => {
  const tracking = useMemo(() => createSearchTracker("global"), []);
  const handleCopied = tracking.flush;
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState("");
  const {
    category,
    categoryCounts,
    hits,
    kind,
    kindCounts,
    query,
    reset,
    search,
    status,
    total,
  } = usePagefindSearch();
  const { recent, bookmarks } = useLibraryState();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const isLoading = status === "loading";
  const hasHits = hits.length > 0;
  const destinations = category
    ? []
    : matchingDestinations(trimmedQuery).filter(
        (link) =>
          (hasQuery || link.href !== currentPath) &&
          (!kind || link.key === RESULT_KINDS[kind].nav)
      );
  const inScope = (item: SearchSummary) => !kind || item.kind === kind;
  const history = recent.filter(inScope);
  const references = history.length
    ? history
    : SUGGESTED_REFERENCES.filter(inScope);
  const filterLabel = kind
    ? RESULT_KINDS[kind].label
    : categoryLabel(category ?? "");
  const showNoResults =
    hasQuery && status === "ready" && !hasHits && !destinations.length;
  const showUnavailable = hasQuery && status === "unavailable";
  useEffect(() => {
    if (showUnavailable) {
      trackSearchUnavailable("global");
    }
    return tracking.cancel;
  }, [showUnavailable, tracking]);
  const showBrowseAll = status === "ready" && total > hits.length;
  const count = total + destinations.length;
  const resultsHeading =
    total > hits.length
      ? `Top ${hits.length + destinations.length} of ${count} results`
      : `${count} ${count === 1 ? "result" : "results"}`;
  const browse = getBrowseAction(trimmedQuery, kind ?? hits[0]?.kind);

  const selectedHit = isLoading
    ? undefined
    : hits.find((item) => item.url === selectedValue);
  const selectedArtifact = hasQuery
    ? selectedHit
    : references.find((item) => item.url === selectedValue);
  const selectedQuickLink = destinations.find(
    (link) => link.href === selectedValue
  );

  const changeOpen = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      reset();
      setSelectedValue("");
      if (!nextOpen) {
        tracking.flush();
        return;
      }
      announce(
        "Search dialog opened. Type an artifact, registry key or event ID."
      );
    },
    [reset, tracking]
  );

  useSearchShortcut({ open, onOpenChange: changeOpen });

  const runSearch = useCallback(
    async (
      nextQuery: string,
      nextCategory: string | null,
      nextKind: SearchHitKind | null,
      filtering = false
    ) => {
      if (!filtering) {
        tracking.cancel();
      }
      searchInputRef.current?.focus();
      setSelectedValue("");
      const outcome = await search(nextQuery, nextCategory, nextKind);
      if (outcome === null) {
        return;
      }
      // Preserve a page selected with the arrow keys while the index loaded.
      setSelectedValue((value) => value || outcome.hits[0]?.url || "");
      if (!filtering) {
        tracking.schedule(nextQuery, outcome.total);
      }
    },
    [search, tracking]
  );

  const handleQueryChange = useCallback(
    (nextQuery: string) =>
      runSearch(nextQuery, nextQuery.trim() ? category : null, kind),
    [runSearch, category, kind]
  );

  const handleCategoryChange = useCallback(
    (nextCategory: string | null) => {
      trackCategoryFilterUsed(nextCategory ?? "all", "global");
      return runSearch(query, nextCategory, null, true);
    },
    [runSearch, query]
  );

  const handleSelect = (selection: SearchSummary | string) => {
    const url = typeof selection === "string" ? selection : selection.url;
    if (hasQuery) {
      tracking.select(url, typeof selection === "string" ? "browse" : "result");
    }
    if (typeof selection !== "string") {
      recentArtifacts(selection);
    }
    setOpen(false);
    announce("Navigating to result");
    navigate(url);
  };

  const primaryAction = () => {
    if (selectedArtifact) {
      return {
        primaryActionLabel: RESULT_KINDS[selectedArtifact.kind].action,
        onAction: () => handleSelect(selectedArtifact),
      };
    }
    if (selectedQuickLink) {
      return {
        primaryActionLabel: "Open page",
        onAction: () => handleSelect(selectedQuickLink.href),
      };
    }
    if (selectedValue === BROWSE_ALL_VALUE) {
      return {
        primaryActionLabel: "Open catalog",
        onAction: () => handleSelect(browse.href),
      };
    }
    return {
      primaryActionLabel: showNoResults && !filterLabel ? "Search" : "",
      onAction: () => handleQueryChange(selectedValue),
    };
  };

  return (
    <CommandDialog
      label="Search DFIRHub"
      onOpenChange={changeOpen}
      onSelectionChange={setSelectedValue}
      open={open}
      selectedValue={selectedValue}
      trigger={<SearchTrigger />}
    >
      <CommandInput
        aria-describedby="search-instructions"
        data-search-input
        onKeyDown={(event) => {
          if (
            selectedArtifact &&
            (event.metaKey || event.ctrlKey) &&
            event.key.toLowerCase() === "s" &&
            !event.altKey &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            if (!event.repeat) {
              toggleBookmark(selectedArtifact.url);
            }
          }
        }}
        onValueChange={handleQueryChange}
        placeholder="Search DFIRHub…"
        ref={searchInputRef}
        value={query}
      />
      <div className="sr-only" id="search-instructions">
        Search artifacts, collections, registry keys, event IDs and pages. Use
        the arrow keys to select a result. Press Enter to open it.
      </div>

      <SearchSources
        active={kind}
        counts={kindCounts}
        onChange={(source) => runSearch(query, null, source, true)}
      />

      <CommandResults
        input={searchInputRef}
        busy={isLoading}
        label="Search results"
        heading={
          hasQuery
            ? isLoading
              ? "Searching…"
              : showUnavailable
                ? "Search unavailable"
                : resultsHeading
            : history.length
              ? "Recent"
              : "Suggested"
        }
        tools={
          hasQuery &&
          !kind &&
          !showUnavailable && (
            <CategoryFilter
              activeCategory={category}
              counts={categoryCounts}
              onChange={handleCategoryChange}
            />
          )
        }
        selection={selectedValue}
        values={(hasQuery ? hits : references).map((hit) => hit.url)}
        onSelect={setSelectedValue}
        previewLabel="Reference details"
        preview={
          selectedQuickLink ? (
            <PageInspector link={selectedQuickLink} />
          ) : selectedValue === BROWSE_ALL_VALUE ? (
            <>
              <div className="inspect-heading">
                <SearchIcon className="size-4" />
                Catalog search
              </div>
              <h3>{browse.label}</h3>
              <p>
                Keep “{trimmedQuery}” in the catalog search field to see more
                results and filter the full list.
              </p>
            </>
          ) : (
            selectedArtifact && (
              <ReferenceInspector
                hit={selectedArtifact}
                saved={bookmarks.includes(selectedArtifact.url)}
                query={trimmedQuery}
                onSearch={(term) =>
                  runSearch(term, null, selectedArtifact.kind)
                }
              />
            )
          )
        }
      >
        {!hasQuery && (
          <CommandGroup>
            {references.map((artifact) => (
              <SearchResultItem
                hit={artifact}
                key={artifact.url}
                onSelect={() => handleSelect(artifact)}
              />
            ))}
          </CommandGroup>
        )}

        {destinations.length > 0 && (
          <CommandGroup heading={hasQuery ? undefined : "Go to"}>
            {destinations.map(({ href, key, label, keys }) => {
              const Icon = pageIcons[key];
              return (
                <CommandItem
                  className="command-page"
                  key={href}
                  onSelect={() => handleSelect(href)}
                  value={href}
                >
                  <span
                    aria-hidden="true"
                    className="palette-icon"
                    data-source={key}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="font-medium">{label}</span>
                  <span
                    aria-hidden="true"
                    className="ml-auto hidden items-center gap-1 sm:flex"
                  >
                    {keys.map((shortcut) => (
                      <kbd
                        key={shortcut}
                        className="kbd h-5 min-w-5 border-overlay/10 bg-transparent px-1 uppercase"
                      >
                        {shortcut}
                      </kbd>
                    ))}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto size-4 text-muted-foreground sm:hidden"
                  />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {isLoading && !hasHits && !destinations.length && <CommandLoading />}

        {showNoResults && (
          <>
            <CommandEmpty
              title={`No results for “${trimmedQuery}”${filterLabel ? ` in ${filterLabel}` : ""}`}
            >
              {filterLabel ? (
                <button
                  className="focus-ring rounded-sm text-console-accent hover:underline"
                  onClick={() => handleCategoryChange(null)}
                  type="button"
                >
                  Search all categories
                </button>
              ) : (
                <p>Try a file name, part of a path or an event ID.</p>
              )}
            </CommandEmpty>
            {!filterLabel && (
              <CommandSuggestions
                onSelect={handleQueryChange}
                suggestions={SUGGESTED_QUERIES}
              />
            )}
          </>
        )}

        {showUnavailable && (
          <CommandEmpty title="The search index is unavailable.">
            <button
              className="focus-ring mr-4 rounded-sm text-console-accent hover:underline"
              onClick={() => runSearch(query, category, kind)}
              type="button"
            >
              Retry
            </button>
            <a
              className="focus-ring rounded-sm hover:underline"
              href={browse.href}
            >
              {browse.label}
            </a>
          </CommandEmpty>
        )}

        {hasQuery && hasHits && (
          <CommandGroup>
            {hits.map((hit) => (
              <SearchResultItem
                disabled={isLoading}
                hit={hit}
                key={hit.id}
                onSelect={() => handleSelect(hit)}
                query={trimmedQuery}
              />
            ))}
            {showBrowseAll && (
              <CommandItem
                className="font-medium text-console-accent text-sm"
                onSelect={() => handleSelect(browse.href)}
                value={BROWSE_ALL_VALUE}
              >
                <span>{browse.label}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="ml-auto size-4 transition-transform group-data-[selected=true]:translate-x-0.5"
                />
              </CommandItem>
            )}
          </CommandGroup>
        )}
      </CommandResults>

      {!(showNoResults && filterLabel) &&
        (!showUnavailable || destinations.length > 0) && (
          <SearchFooter
            reference={open ? selectedArtifact : undefined}
            onCopied={handleCopied}
            {...primaryAction()}
          />
        )}
    </CommandDialog>
  );
};
