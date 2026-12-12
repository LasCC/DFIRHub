import { navigate } from "astro:transitions/client";
import { ArrowRight, Search as SearchIcon, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { NAV_ICONS } from "@/components/layout/navigationIcons";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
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
import { NAV_SHORTCUTS } from "@/lib/navigation";
import { SITE_URL } from "@/lib/site";
import { traceMarks } from "@/lib/traceMarks";
import { cn } from "@/lib/utils";

import { CategoryChips } from "./CategoryChips";
import {
  BROWSE_ALL_VALUE,
  SUGGESTED_QUERIES,
  copyKapeCommand,
  getBrowseAction,
} from "./searchActions";
import { SearchFooter } from "./SearchFooter";
import { categoryLabel, RESULT_KINDS } from "./searchResult";
import type { SearchSummary } from "./searchResult";
import { SearchResultItem } from "./SearchResultItem";
import { usePagefindSearch } from "./usePagefindSearch";
import { useRecentArtifacts } from "./useRecentArtifacts";

const COPIED_FEEDBACK_MS = 1500;
const SKELETON_ROW_COUNT = 3;

const SearchSkeleton = () => (
  <div
    aria-hidden="true"
    className="animate-pulse space-y-6 p-5 motion-reduce:animate-none"
  >
    {Array.from({ length: SKELETON_ROW_COUNT }, (_, row) => (
      <div className="space-y-2.5" key={row}>
        <div className="h-3 w-1/3 rounded bg-overlay/[0.08]" />
        <div className="h-2.5 w-4/5 rounded bg-overlay/[0.05]" />
      </div>
    ))}
  </div>
);

const SelectionSignal = ({ value }: { value: string }) => (
  <svg
    aria-hidden="true"
    className="pointer-events-none hidden w-36 shrink-0 text-primary opacity-50 [mask-image:radial-gradient(ellipse,#000_5%,transparent_72%)] sm:block"
    fill="none"
    viewBox="0 0 420 104"
  >
    <path
      d={traceMarks(SITE_URL + value)}
      stroke="currentColor"
      strokeWidth="4"
    />
  </svg>
);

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

export const Search = () => {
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
  const showSkeleton = hasQuery && isLoading;
  const showNoResults = hasQuery && status === "ready" && !hasHits;
  const showUnavailable = hasQuery && status === "unavailable";
  useEffect(() => {
    if (showUnavailable) {
      trackSearchUnavailable("global");
    }
    return tracking.cancel;
  }, [showUnavailable, tracking]);
  const showChips = hasQuery && status !== "unavailable";
  const showBrowseAll = hasQuery && hasHits && total > hits.length;
  const resultsHeading =
    total > hits.length
      ? `Top ${hits.length} of ${total} results`
      : `${total} ${total === 1 ? "result" : "results"}`;
  const browse = getBrowseAction(trimmedQuery, hits[0]?.kind);

  const selectedArtifact = (hasQuery ? hits : recent).find(
    (artifact) => artifact.url === selectedValue
  );
  const kapeName =
    selectedArtifact && RESULT_KINDS[selectedArtifact.kind].canCopy
      ? selectedArtifact.kapeName
      : undefined;
  const selectedQuickLink = NAV_SHORTCUTS.find(
    (link) => link.href === selectedValue
  );

  const getPrimaryActionLabel = (): string => {
    if (selectedValue === BROWSE_ALL_VALUE) {
      return "Open catalog";
    }
    if (selectedArtifact) {
      return RESULT_KINDS[selectedArtifact.kind].action;
    }
    return selectedQuickLink ? `Go to ${selectedQuickLink.label}` : "";
  };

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
      setSelectedValue(outcome.hits[0]?.url ?? "");
      if (!filtering) {
        tracking.schedule(nextQuery, outcome.total);
      }
      announce(`${outcome.total} results found`);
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

  const handleClearQuery = useCallback(() => {
    tracking.cancel();
    reset();
    setSelectedValue("");
    searchInputRef.current?.focus();
  }, [reset, tracking]);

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
        placeholder="Artifacts, keys, or event IDs"
        ref={searchInputRef}
        trailing={
          query ? (
            <button
              aria-label="Clear search"
              className="focus-ring flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              onClick={handleClearQuery}
              onMouseDown={(event) => event.preventDefault()}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          ) : (
            <SelectionSignal value={selectedValue} />
          )
        }
        value={query}
      />

      <div
        aria-hidden="true"
        className={cn(
          "-mt-px h-px origin-left bg-primary/60 transition-opacity duration-200",
          isLoading ? "animate-pulse opacity-100" : "opacity-0"
        )}
      />

      {showChips && (
        <CategoryChips
          activeCategory={category}
          counts={categoryCounts}
          onChange={handleCategoryChange}
        />
      )}

      <div className="sr-only" id="search-instructions">
        Search artifacts, collections, registry keys and event IDs. Use the
        arrow keys to navigate and Enter to open a result.
      </div>

      {!hasQuery && (
        <CommandSuggestions
          onSelect={handleQueryChange}
          suggestions={SUGGESTED_QUERIES}
        />
      )}

      <CommandList
        aria-busy={isLoading}
        label="Search results"
        className="max-h-[min(32rem,68dvh)]"
      >
        {showSkeleton && <SearchSkeleton />}

        {showNoResults && (
          <div className="flex flex-col items-center gap-2 px-5 py-10 text-center wrap-anywhere">
            <output className="block font-medium text-foreground">
              No results for &ldquo;{trimmedQuery}&rdquo;
              {category && ` in ${categoryLabel(category)}`}
            </output>
            <p className="text-muted-foreground text-sm">
              Try a file name, part of a path or an event ID.
            </p>
            {category && (
              <button
                className="focus-ring rounded-sm text-console-accent text-sm hover:underline"
                onClick={() => handleCategoryChange(null)}
                type="button"
              >
                Search all categories
              </button>
            )}
          </div>
        )}

        {showUnavailable && (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <output className="block text-muted-foreground text-sm">
              The search index is not available right now.
            </output>
            <a
              className="focus-ring rounded-sm text-console-accent text-sm hover:underline"
              href={browse.href}
            >
              {browse.label}
            </a>
          </div>
        )}

        {!hasQuery && recent.length > 0 && (
          <CommandGroup heading="Recent">
            {recent.map((artifact) => (
              <SearchResultItem
                hit={artifact}
                key={artifact.url}
                onSelect={() => handleSelect(artifact)}
              />
            ))}
          </CommandGroup>
        )}

        {!hasQuery && (
          <CommandGroup heading="Quick navigation">
            {NAV_SHORTCUTS.map(({ href, key, label, keys }) => {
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
                    <Icon className="size-4.5" />
                  </span>
                  <span className="font-medium">{label}</span>
                  <span
                    aria-hidden="true"
                    className="ml-auto hidden items-center gap-1 sm:flex"
                  >
                    {keys.map((shortcut) => (
                      <kbd
                        key={shortcut}
                        className="kbd group-data-[selected=true]:border-primary/25 group-data-[selected=true]:text-console-accent"
                      >
                        {shortcut}
                      </kbd>
                    ))}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-auto size-4 text-muted-foreground group-data-[selected=true]:text-console-accent sm:hidden"
                  />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {hasQuery && hasHits && (
          <CommandGroup heading={resultsHeading}>
            {hits.map((hit) => (
              <SearchResultItem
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

      {!(showNoResults || showUnavailable) && (
        <SearchFooter
          copied={copied === kapeName}
          onCopy={kapeName ? () => copySelectedCommand(kapeName) : undefined}
          primaryActionLabel={getPrimaryActionLabel()}
        />
      )}
    </CommandDialog>
  );
};
