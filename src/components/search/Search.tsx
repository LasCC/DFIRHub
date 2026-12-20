import { navigate } from "astro:transitions/client";
import { ArrowRight, Search as SearchIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { NAV_ICONS } from "@/components/layout/navigationIcons";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandSuggestions,
} from "@/components/ui/command";
import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useIsMac } from "@/hooks/useIsMac";
import { useSearchShortcut } from "@/hooks/useSearchShortcut";
import {
  createSearchTracker,
  trackCategoryFilterUsed,
  trackCopyCommand,
  trackSearchUnavailable,
} from "@/lib/analytics";
import { announce } from "@/lib/announce";

import { CategoryFilter } from "./CategoryFilter";
import {
  BROWSE_ALL_VALUE,
  SUGGESTED_QUERIES,
  SUGGESTED_REFERENCES,
  copyKapeCommand,
  getBrowseAction,
  matchingDestinations,
} from "./searchActions";
import { SearchFooter } from "./SearchFooter";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchSummary } from "./searchResult";
import { SearchResultItem } from "./SearchResultItem";
import { usePagefindSearch } from "./usePagefindSearch";
import { useRecentArtifacts } from "./useRecentArtifacts";

const COPIED_FEEDBACK_MS = 1500;

const SearchTrigger = (props: ComponentProps<"button">) => {
  const isMac = useIsMac();
  return (
    <button
      {...props}
      aria-keyshortcuts="Control+K Meta+K"
      aria-label="Open search dialog"
      className="focus-ring flex size-9 items-center justify-center gap-2 rounded-lg text-muted-foreground text-sm transition-colors hover:border-primary/60 hover:text-foreground sm:h-8 sm:w-auto sm:border sm:bg-card sm:px-2.5"
      data-search-trigger
      type="button"
    >
      <SearchIcon aria-hidden="true" className="size-4 text-console-accent" />
      <span className="hidden sm:inline">Search</span>
      <kbd aria-hidden="true" className="kbd ml-1 gap-1 max-sm:hidden!">
        {isMac ? "⌘" : "Ctrl"} K
      </kbd>
    </button>
  );
};

export const Search = ({ currentPath }: { currentPath: string }) => {
  const tracking = useMemo(() => createSearchTracker("global"), []);
  const [open, setOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState("");
  const [copied, triggerCopied] =
    useCopyFeedbackKeyed<string>(COPIED_FEEDBACK_MS);
  const {
    category,
    categoryCounts,
    hits,
    query,
    reset,
    search,
    status,
    total,
  } = usePagefindSearch();
  const { recent, refresh, remember } = useRecentArtifacts();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const isLoading = status === "loading";
  const hasHits = hits.length > 0;
  const destinations = category
    ? []
    : matchingDestinations(trimmedQuery).filter(
        (link) => hasQuery || link.href !== currentPath
      );
  const references = recent.length ? recent : SUGGESTED_REFERENCES;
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
  const browse = getBrowseAction(trimmedQuery, hits[0]?.kind);

  const selectedArtifact = isLoading
    ? undefined
    : (hasQuery ? hits : references).find(
        (artifact) => artifact.url === selectedValue
      );
  const kapeName =
    selectedArtifact && RESULT_KINDS[selectedArtifact.kind].canCopy
      ? selectedArtifact.kapeName
      : undefined;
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
      refresh();
      announce(
        "Search dialog opened. Type an artifact, registry key or event ID."
      );
    },
    [reset, refresh, tracking]
  );

  const copySelectedCommand = useCallback(
    async (name: string) => {
      try {
        await copyKapeCommand(name);
        tracking.flush();
        trackCopyCommand("kape", name, "global");
        triggerCopied(name);
        announce("KAPE command copied");
      } catch {
        announce("Could not copy the KAPE command");
      }
    },
    [triggerCopied, tracking]
  );

  useSearchShortcut({ open, onOpenChange: changeOpen });

  useEffect(() => {
    if (!open || !kapeName) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const input = searchInputRef.current;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "c" ||
        input?.selectionStart !== input?.selectionEnd
      ) {
        return;
      }
      event.preventDefault();
      copySelectedCommand(kapeName);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, copySelectedCommand, kapeName]);

  const runSearch = useCallback(
    async (
      nextQuery: string,
      nextCategory: string | null,
      filtering = false
    ) => {
      if (!filtering) {
        tracking.cancel();
      }
      searchInputRef.current?.focus();
      setSelectedValue("");
      const outcome = await search(nextQuery, nextCategory);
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
      runSearch(nextQuery, nextQuery.trim() ? category : null),
    [runSearch, category]
  );

  const handleCategoryChange = useCallback(
    (nextCategory: string | null) => {
      trackCategoryFilterUsed(nextCategory ?? "all", "global");
      return runSearch(query, nextCategory, true);
    },
    [runSearch, query]
  );

  const handleSelect = (selection: SearchSummary | string) => {
    const url = typeof selection === "string" ? selection : selection.url;
    if (hasQuery) {
      tracking.select(url, typeof selection === "string" ? "browse" : "result");
    }
    if (typeof selection !== "string") {
      remember(selection);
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
      primaryActionLabel: showNoResults && !category ? "Search" : "",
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
        onValueChange={handleQueryChange}
        placeholder="Search DFIRHub…"
        ref={searchInputRef}
        value={query}
      />
      <div className="sr-only" id="search-instructions">
        Search artifacts, collections, registry keys, event IDs and pages. Use
        the arrow keys to select a result. Press Enter to open it.
      </div>

      {hasQuery &&
        !showUnavailable &&
        (hasHits || category || destinations.length > 0) && (
          <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 px-[1.125rem] pt-1 font-medium text-muted-foreground text-xs">
            <span aria-live="polite" className="shrink-0 tabular-nums">
              {isLoading ? "Searching…" : resultsHeading}
            </span>
            <CategoryFilter
              activeCategory={category}
              counts={categoryCounts}
              onChange={handleCategoryChange}
            />
          </div>
        )}

      <CommandList aria-busy={isLoading} label="Search results">
        {!hasQuery && (
          <CommandGroup heading={recent.length ? "Recent" : "Suggested"}>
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
              const Icon = NAV_ICONS[key];
              return (
                <CommandItem
                  key={href}
                  onSelect={() => handleSelect(href)}
                  value={href}
                >
                  <span
                    aria-hidden="true"
                    className="text-muted-foreground group-data-[selected=true]:text-console-accent"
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
              title={`No results for “${trimmedQuery}”${category ? ` in ${categoryLabel(category)}` : ""}`}
            >
              {category ? (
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
            {!category && (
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
              onClick={() => runSearch(query, category)}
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
      </CommandList>

      {!(showNoResults && category) &&
        (!showUnavailable || destinations.length > 0) && (
          <SearchFooter
            copied={copied === kapeName}
            onCopy={kapeName ? () => copySelectedCommand(kapeName) : undefined}
            {...primaryAction()}
          />
        )}
    </CommandDialog>
  );
};
