import { navigate } from "astro:transitions/client";
import { ArrowRight, Search as SearchIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { useSearchShortcut } from "@/components/layout/useSearchShortcut";
import { toggleBookmark } from "@/components/reference/library";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandLoading,
  CommandSuggestions,
} from "@/components/ui/command";
import { ShortcutModifier } from "@/components/ui/ShortcutModifier";
import {
  createSearchTracker,
  trackCategoryFilterUsed,
  trackSearchUnavailable,
} from "@/lib/analytics";
import { announce } from "@/lib/announce";
import { categoryLabel, RESULT_KINDS } from "@/lib/references";
import type { SearchHitKind, SearchSummary } from "@/lib/references";
import { locationLink } from "@/lib/windowsPath";

import { CategoryFilter } from "./CategoryFilter";
import { CommandResults } from "./CommandResults";
import { loadQuickFind, quickFindGroups } from "./quickFind";
import type { QuickFindIndex } from "./quickFind";
import { PageInspector, ReferenceInspector } from "./ReferenceInspector";
import {
  BROWSE_ALL_VALUE,
  SUGGESTED_QUERIES,
  getBrowseAction,
  matchingDestinations,
} from "./searchActions";
import { SearchFooter } from "./SearchFooter";
import { SearchResultItem } from "./SearchResultItem";
import { PageIcon, SearchSources } from "./SearchSources";
import { usePagefindSearch } from "./usePagefindSearch";

const SearchTrigger = (props: ComponentProps<"button">) => (
  <button
    {...props}
    aria-keyshortcuts="Control+K Meta+K"
    aria-label="Open search dialog"
    className="focus-ring inline-flex size-9 items-center justify-center gap-2 rounded-lg text-muted-foreground text-sm transition-colors sm:h-[34px] sm:w-auto sm:border sm:bg-card sm:px-2.5"
    data-search-trigger
    type="button"
  >
    <SearchIcon aria-hidden="true" className="size-4" />
    <span className="hidden sm:inline">Quick find</span>
    <kbd aria-hidden="true" className="kbd ml-1 shrink-0 gap-1 max-sm:hidden!">
      <ShortcutModifier />
      <span>K</span>
    </kbd>
  </button>
);

interface SearchProps {
  currentPath: string;
  bookmarks: string[];
  recent: SearchSummary[];
}

export const Search = ({ currentPath, bookmarks, recent }: SearchProps) => {
  const tracking = useMemo(() => createSearchTracker("global"), []);
  const handleCopied = tracking.flush;
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState("");
  // Keep the list in place when saving a suggestion. The preview and bookmark
  // icon update immediately. Regroup on open, scope change or clearing a query.
  const [initialBookmarks, setInitialBookmarks] = useState<string[]>([]);
  const [quickFind, setQuickFind] = useState<QuickFindIndex>();
  const [pendingPreview, setPendingPreview] = useState<SearchSummary>();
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
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    loadQuickFind(initialBookmarks, (index) => {
      if (!cancelled) {
        setQuickFind(index);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, initialBookmarks]);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const isLoading = status === "loading";
  const hasHits = hits.length > 0;
  const groups =
    open && !hasQuery
      ? quickFindGroups(
          quickFind,
          kind,
          recent,
          initialBookmarks.filter((url) => bookmarks.includes(url))
        )
      : [];
  const references = groups.flatMap((group) => group.items);
  const waiting = !hasQuery && !quickFind && !references.length;
  const destinations =
    category || waiting
      ? []
      : matchingDestinations(trimmedQuery).filter(
          (link) =>
            (hasQuery || link.href !== currentPath) &&
            (!kind || link.key === RESULT_KINDS[kind].nav)
        );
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
      setPendingPreview(undefined);
      setSelectedValue("");
      if (!nextOpen) {
        tracking.flush();
        return;
      }
      setInitialBookmarks(bookmarks);
      announce(
        "Search dialog opened. Type an artifact, path, registry key or event ID."
      );
    },
    [bookmarks, reset, tracking]
  );

  useSearchShortcut({ open, onOpenChange: changeOpen });

  const runSearch = async (
    nextQuery: string,
    nextCategory: string | null,
    nextKind: SearchHitKind | null,
    filtering = false
  ) => {
    if (!filtering) {
      tracking.cancel();
    }
    searchInputRef.current?.focus();
    // Retain the reader's place through the debounce. Only the active
    // selection can be opened, copied or saved.
    if (!isLoading) {
      setPendingPreview(selectedArtifact);
    }
    if (!nextQuery.trim()) {
      setInitialBookmarks(bookmarks);
    }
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
  };

  const handleQueryChange = (nextQuery: string) =>
    runSearch(nextQuery, nextQuery.trim() ? category : null, kind);

  const handleCategoryChange = (nextCategory: string | null) => {
    trackCategoryFilterUsed(nextCategory ?? "all", "global");
    return runSearch(query, nextCategory, null, true);
  };

  const handleSelect = (selection: SearchSummary | string) => {
    const url = typeof selection === "string" ? selection : selection.url;
    if (hasQuery) {
      tracking.select(url, typeof selection === "string" ? "browse" : "result");
    }
    setOpen(false);
    announce("Navigating to result");
    navigate(
      typeof selection === "string"
        ? url
        : locationLink(url, selection.pathFilter)
    );
  };

  const previewHit =
    selectedArtifact ?? (isLoading ? pendingPreview : undefined);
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
      primaryActionLabel:
        isLoading && previewHit
          ? RESULT_KINDS[previewHit.kind].action
          : showNoResults && !filterLabel
            ? "Search"
            : "",
      onAction: () => handleQueryChange(selectedValue),
    };
  };

  const palette = open && (
    <CommandDialog
      accent={kind ? `var(--${RESULT_KINDS[kind].nav})` : undefined}
      className={hasQuery ? undefined : "quick-find"}
      label="Search DFIRHub"
      onClose={() => changeOpen(false)}
      onSelectionChange={setSelectedValue}
      selectedValue={selectedValue}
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
        placeholder="Artifacts, paths or IDs"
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
        onChange={(source) => {
          if (source === kind && !category) {
            searchInputRef.current?.focus();
          } else {
            runSearch(query, null, source, true);
          }
        }}
      />

      <CommandResults
        key={kind ?? "All"}
        input={searchInputRef}
        busy={isLoading || waiting}
        label="Search results"
        heading={
          hasQuery
            ? isLoading
              ? "Searching…"
              : showUnavailable
                ? "Search unavailable"
                : resultsHeading
            : "Quick access"
        }
        compactHeading={
          hasQuery && !isLoading && !showUnavailable && total > hits.length
            ? `${hits.length + destinations.length} of ${count}`
            : undefined
        }
        tools={
          hasQuery &&
          !kind &&
          !showUnavailable && (
            <CategoryFilter
              activeCategory={category}
              counts={categoryCounts}
              pending={isLoading}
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
            previewHit && (
              <ReferenceInspector
                hit={previewHit}
                saved={bookmarks.includes(previewHit.url)}
                query={trimmedQuery}
                onSearch={(term) => runSearch(term, null, previewHit.kind)}
              />
            )
          )
        }
      >
        {waiting && <CommandLoading label="Loading references…" />}
        {groups.map(({ label, items }) => (
          <CommandGroup key={label} heading={label}>
            {items.map((artifact) => (
              <SearchResultItem
                hit={artifact}
                saved={label !== "Saved" && bookmarks.includes(artifact.url)}
                key={artifact.url}
                onSelect={() => handleSelect(artifact)}
              />
            ))}
          </CommandGroup>
        ))}

        {destinations.length > 0 && (
          <CommandGroup heading={hasQuery ? undefined : "Go to"}>
            {destinations.map(({ href, key, label }) => (
              <CommandItem
                className="command-page"
                key={href}
                onSelect={() => handleSelect(href)}
                value={href}
              >
                <PageIcon page={key} />
                <span className="font-medium">{label}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="ml-auto size-4 text-muted-foreground"
                />
              </CommandItem>
            ))}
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
                className="font-medium text-console-accent"
                onSelect={() => handleSelect(browse.href)}
                value={BROWSE_ALL_VALUE}
              >
                <span>{browse.label}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="ml-auto size-4 transition-transform group-aria-selected:translate-x-0.5"
                />
              </CommandItem>
            )}
          </CommandGroup>
        )}
      </CommandResults>

      <SearchFooter
        reference={open ? previewHit : undefined}
        onCopied={handleCopied}
        pending={isLoading && !selectedQuickLink}
        {...primaryAction()}
      />
    </CommandDialog>
  );

  return (
    <>
      <SearchTrigger
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => changeOpen(true)}
      />
      {palette}
    </>
  );
};
