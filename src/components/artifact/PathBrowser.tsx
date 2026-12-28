import {
  Check,
  ChevronRight,
  Copy,
  ListFilter,
  Rows3,
  Search,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, useRef } from "react";

import { useCopyFeedbackKeyed } from "../../hooks/useCopyFeedback";
import { trackCopyPath } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import type { KapeTargetEntry } from "../../lib/kapeEntries";
import {
  isPerUserEntry,
  joinPathAndMask,
  pathParts,
} from "../../lib/kapeEntries";
import { artifactPath } from "../../lib/routes";
import { matchesWindowsPath } from "../../lib/windowsPath";
import { Panel } from "../ui/Panel";
import { observeScrollFrame } from "../ui/scrollFrame";

interface PathBrowserProps {
  target: { name: string; slug: string; isCompound: boolean };
  groups: { name: string; slug: string; entries: KapeTargetEntry[] }[];
}

async function copyToClipboard(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    announce(`${label} copied to clipboard`);
    return true;
  } catch {
    announce(`Could not copy the ${label.toLowerCase()}`);
    return false;
  }
}

// ─── Path segment parser ───
interface PathSegment {
  text: string;
  type: "drive" | "separator" | "envvar" | "dir" | "mask";
}

function parsePathSegments(pathStr: string, fileMask?: string): PathSegment[] {
  const { directory, mask } = pathParts(pathStr, fileMask);
  const segments: PathSegment[] = [];
  // Match: drive letter, env vars (%...%), separators (\), and directory names
  const regex =
    /(?<drive>[A-Za-z]:)|(?<envvar>%[^%]+%)|(?<separator>[\\/])|[^\\/]+/gu;
  for (const match of directory.matchAll(regex)) {
    const groups = match.groups;
    const type = groups?.drive
      ? "drive"
      : groups?.envvar
        ? "envvar"
        : groups?.separator
          ? "separator"
          : "dir";
    segments.push({ text: match[0], type });
  }
  if (mask) {
    segments.push({ text: mask, type: "mask" });
  }
  return segments;
}

const SEGMENT_CLASSES: Record<PathSegment["type"], string> = {
  drive: "font-normal text-foreground/80",
  separator: "font-normal text-foreground/45",
  envvar: "font-normal text-console-accent",
  mask: "text-console-accent",
  dir: "font-normal text-foreground/80",
};

function toggleMember(previous: Set<string>, value: string) {
  const next = new Set(previous);
  if (next.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return next;
}

function categoryOf(entry: KapeTargetEntry) {
  return entry.category || "File";
}

function matchesEntry(
  entry: KapeTargetEntry,
  query: string,
  categories: Set<string>
) {
  if (categories.size > 0 && !categories.has(categoryOf(entry))) {
    return false;
  }
  return (
    !query ||
    matchesWindowsPath(joinPathAndMask(entry.path, entry.fileMask), query) ||
    entry.name?.toLowerCase().includes(query) ||
    entry.comment?.toLowerCase().includes(query)
  );
}

function isDistinctName(entryName: string | undefined, ownerName: string) {
  return (
    Boolean(entryName) && entryName?.toLowerCase() !== ownerName.toLowerCase()
  );
}

// ─── PathEntry sub-component ───
interface PathEntryProps {
  entry: KapeTargetEntry;
  copiedPath: string | null;
  onCopy: (path: string) => void;
  showName: boolean;
  compact: boolean;
}

const PathEntry = ({
  entry,
  copiedPath,
  onCopy,
  showName,
  compact,
}: PathEntryProps) => {
  const fullPath = joinPathAndMask(entry.path, entry.fileMask);
  const isCopied = copiedPath === fullPath;
  const segments = useMemo(
    () => parsePathSegments(entry.path, entry.fileMask),
    [entry.path, entry.fileMask]
  );
  // The last folder is what to look for. The ones above it stay quieter.
  const lastFolder = segments.findLastIndex(({ type }) => type === "dir");

  return (
    <button
      className="path-entry group relative flex w-full cursor-pointer items-start justify-between px-4 py-3 text-left transition-colors hover:bg-primary/5"
      onClick={() => onCopy(fullPath)}
      type="button"
    >
      <span className="sr-only">Copy path: </span>
      <img
        alt=""
        className="mt-0.5 mr-3 shrink-0 max-sm:hidden"
        width="17"
        height="20"
        src="/sources/document.svg"
      />
      <div className="min-w-0 flex-1">
        <code className="block font-mono text-sm leading-6 wrap-anywhere">
          {segments.map((seg, index) => (
            <span
              className={
                index === lastFolder
                  ? "text-foreground"
                  : SEGMENT_CLASSES[seg.type]
              }
              key={index}
            >
              {seg.text}
              {seg.type === "separator" && <wbr />}
            </span>
          ))}
        </code>
        {showName && (
          <div className="mt-1 text-muted-foreground text-xs">{entry.name}</div>
        )}
        {!compact && entry.comment && (
          <p className="mt-1 text-muted-foreground text-xs">{entry.comment}</p>
        )}
      </div>
      <span
        className={`relative ml-2 shrink-0 rounded-md p-1.5 transition-[color,opacity] sm:ml-4 ${
          isCopied
            ? "text-primary"
            : "text-muted-foreground opacity-60 hover:text-foreground group-hover:opacity-100 group-focus-visible:opacity-100"
        }`}
        aria-hidden="true"
        title={isCopied ? "Copied" : "Copy path"}
      >
        {isCopied ? (
          <Check aria-hidden="true" size={14} />
        ) : (
          <Copy aria-hidden="true" size={14} />
        )}
      </span>
    </button>
  );
};

// ─── Main component ───
export const PathBrowser = ({ target, groups }: PathBrowserProps) => {
  const [copiedPath, triggerCopied] = useCopyFeedbackKeyed<string>();
  // For compound targets, default-expand the first group so visitors land on
  // visible content instead of a row of collapsed accordions.
  const [expandedTargets, setExpandedTargets] = useState<Set<string>>(
    () => new Set(target.isCompound && groups[0] ? [groups[0].slug] : [])
  );
  const viewport = useRef<HTMLElement>(null);
  const resetScroll = () => {
    if (viewport.current) {
      viewport.current.scrollTop = 0;
    }
  };
  const input = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState("");
  const [openedWithFilter, setOpenedWithFilter] = useState(false);
  useEffect(() => {
    const readLocation = (event?: PopStateEvent) => {
      const term = new URLSearchParams(location.search).get("path") ?? "";
      setOpenedWithFilter(Boolean(term));
      setFilter((!event && input.current?.value) || term);
    };
    readLocation();
    window.addEventListener("popstate", readLocation);
    return () => window.removeEventListener("popstate", readLocation);
  }, []);
  const changeFilter = (value: string) => {
    resetScroll();
    setFilter(value);
    setCollapsedMatches(new Set());
    // Keep an incoming catalog link reloadable without putting unrelated
    // searches typed on this page into the URL.
    if (openedWithFilter) {
      const url = new URL(location.href);
      if (!url.searchParams.has("path")) {
        return;
      }
      if (value) {
        url.searchParams.set("path", value);
      } else {
        url.searchParams.delete("path");
      }
      history.replaceState(history.state, "", url);
    }
  };
  const [compact, setCompact] = useState(false);
  const [showTypes, setShowTypes] = useState(false);
  const [activeCategories, setActiveCategories] = useState<Set<string>>(
    () => new Set()
  );
  const [collapsedMatches, setCollapsedMatches] = useState<Set<string>>(
    () => new Set()
  );
  const pathEntries = useMemo(
    () => groups.flatMap((group) => group.entries),
    [groups]
  );

  // Unique categories for filter chips
  const uniqueCategories = useMemo(
    () => [...new Set(pathEntries.map(categoryOf))].toSorted(),
    [pathEntries]
  );

  // Filtered entries
  const query = filter.toLowerCase().trim();
  const filtering = Boolean(query) || activeCategories.size > 0;
  // Filtered grouped paths for compound display
  const filteredGroups = useMemo(() => {
    if (!filtering) {
      return groups;
    }
    return groups
      .map((group) => {
        const pathQuery = group.name.toLowerCase().includes(query) ? "" : query;
        return {
          ...group,
          entries: group.entries.filter((entry) =>
            matchesEntry(entry, pathQuery, activeCategories)
          ),
        };
      })
      .filter((group) => group.entries.length > 0);
  }, [groups, query, activeCategories, filtering]);

  const handleCopyPath = async (fullPath: string) => {
    if (await copyToClipboard(fullPath, "Path")) {
      triggerCopied(fullPath);
      trackCopyPath(target.name, "single");
    }
  };

  const copyAllKey = JSON.stringify([query, ...activeCategories]);
  const handleCopyAll = async () => {
    const allPaths = filteredGroups
      .flatMap((group) => group.entries)
      .map((e) => joinPathAndMask(e.path, e.fileMask))
      .join("\n");
    if (
      await copyToClipboard(
        allPaths,
        filtering ? "Matching paths" : "All paths"
      )
    ) {
      triggerCopied(copyAllKey);
      trackCopyPath(target.name, "all");
    }
  };

  const showFilter = pathEntries.length > 5 || openedWithFilter;
  const hasProfilePaths = pathEntries.some(isPerUserEntry);
  const visibleCount = filteredGroups.reduce(
    (count, group) => count + group.entries.length,
    0
  );
  // Reveal small result sets, but avoid rendering thousands of path rows
  // for a one-character query against a large KAPE collection.
  const revealMatches = filtering && visibleCount <= 80;
  const copiedAll = copiedPath === copyAllKey;

  if (pathEntries.length === 0) {
    return (
      <Panel headingId="paths-heading" title="Paths on disk">
        <p className="p-6 text-center text-muted-foreground text-sm">
          No file paths defined for this target
        </p>
      </Panel>
    );
  }

  return (
    <Panel
      className="path-browser"
      actions={
        <button
          aria-label={
            filtering
              ? "Copy matching paths to clipboard"
              : "Copy all paths to clipboard"
          }
          className="panel-action focus-ring copy-paths"
          disabled={visibleCount === 0}
          onClick={handleCopyAll}
          type="button"
        >
          {copiedAll ? (
            <Check aria-hidden="true" size={13} />
          ) : (
            <Copy aria-hidden="true" size={13} />
          )}
          {copiedAll
            ? "Copied"
            : filtering
              ? `Copy ${visibleCount}`
              : "Copy all"}
        </button>
      }
      footer={
        hasProfilePaths
          ? "Replace %user% with the name of the user’s profile folder."
          : undefined
      }
      headingId="paths-heading"
      hint={{
        label: "About path patterns",
        text: "An asterisk (*) matches any sequence of characters. Select a row to copy its path, including wildcards. When you filter the list, Copy all includes only matches.",
      }}
      title={
        <>
          <img width="22" height="22" src="/sources/artifacts.svg" alt="" />
          Paths on disk
          <span aria-live="polite" className="trace-count">
            {filtering && `${visibleCount} / `}
            {pathEntries.length}
          </span>
        </>
      }
      toolbar={
        showFilter ? (
          <>
            <div className="detail-search">
              <Search aria-hidden="true" size={15} />
              <input
                ref={input}
                aria-label="Filter paths"
                onChange={(e) => changeFilter(e.target.value)}
                placeholder="Filter paths"
                spellCheck={false}
                type="search"
                value={filter}
              />
              {filtering && (
                <button
                  type="button"
                  className="clear-paths"
                  aria-label="Clear path filters"
                  title="Clear path filters"
                  onClick={() => {
                    changeFilter("");
                    setActiveCategories(new Set());
                    input.current?.focus();
                  }}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              className="panel-action"
              aria-pressed={compact}
              aria-label="Compact paths"
              title="Compact paths"
              onClick={() => setCompact(!compact)}
            >
              <Rows3 aria-hidden="true" size={14} />
              <span className="max-sm:sr-only">Compact</span>
            </button>
            {uniqueCategories.length > 1 && (
              <button
                aria-controls="path-types"
                aria-label={
                  activeCategories.size
                    ? `Types (${activeCategories.size})`
                    : "Types"
                }
                aria-expanded={showTypes}
                className="panel-action"
                onClick={() => setShowTypes(!showTypes)}
                type="button"
              >
                <ListFilter aria-hidden="true" size={14} />
                <span>Types</span>
                {activeCategories.size > 0 && (
                  <span className="type-count">{activeCategories.size}</span>
                )}
              </button>
            )}
            {uniqueCategories.length > 1 && (
              <fieldset
                aria-label="Path types"
                className="scrollbar-thin flex max-h-44 min-w-0 basis-full flex-wrap gap-1.5 overflow-y-auto py-1"
                hidden={!showTypes}
                id="path-types"
              >
                {uniqueCategories.map((cat) => (
                  <button
                    aria-pressed={activeCategories.has(cat)}
                    className="cursor-pointer rounded-md border border-border px-2 py-1 text-muted-foreground text-xs hover:text-foreground aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-console-accent"
                    key={cat}
                    onClick={() => {
                      resetScroll();
                      setActiveCategories((previous) =>
                        toggleMember(previous, cat)
                      );
                      setCollapsedMatches(new Set());
                    }}
                    type="button"
                  >
                    {cat}
                  </button>
                ))}
              </fieldset>
            )}
          </>
        ) : undefined
      }
    >
      <div className="scroll-frame" ref={observeScrollFrame}>
        <section
          className="scroll-viewport evidence-rows"
          ref={viewport}
          data-scroll-focus
          aria-label="Evidence locations"
        >
          <div className="divide-y divide-border">
            {filteredGroups.map((group) => {
              const expanded = revealMatches
                ? !collapsedMatches.has(group.slug)
                : expandedTargets.has(group.slug);
              const entries =
                (!target.isCompound || expanded) &&
                group.entries.map((entry, index) => (
                  <PathEntry
                    copiedPath={copiedPath}
                    entry={entry}
                    key={index}
                    onCopy={handleCopyPath}
                    showName={
                      !compact &&
                      isDistinctName(entry.name, group.name) &&
                      (!entry.comment ||
                        Boolean(
                          query &&
                          entry.name?.toLowerCase().includes(query) &&
                          !entry.comment.toLowerCase().includes(query) &&
                          !matchesWindowsPath(
                            joinPathAndMask(entry.path, entry.fileMask),
                            query
                          )
                        ))
                    }
                    compact={compact}
                  />
                ));
              // Flat list for individual targets
              if (!target.isCompound) {
                return entries;
              }
              // Grouped view for compound targets
              return (
                <div key={group.slug}>
                  <div className="flex items-center justify-between bg-overlay/[0.02] transition-colors hover:bg-overlay/[0.04]">
                    <button
                      aria-expanded={expanded}
                      className="focus-ring flex-1 px-4 py-2.5 text-left font-medium text-sm"
                      onClick={() => {
                        const toggle = revealMatches
                          ? setCollapsedMatches
                          : setExpandedTargets;
                        toggle((previous) =>
                          toggleMember(previous, group.slug)
                        );
                      }}
                      type="button"
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className={`mr-1.5 inline-block h-3.5 w-3.5 align-middle text-(--detail-color) transition-transform ${expanded ? "rotate-90" : ""}`}
                      />
                      {group.name}
                      <span className="ml-2 whitespace-nowrap text-muted-foreground text-xs">
                        {group.entries.length} path
                        {group.entries.length === 1 ? "" : "s"}
                      </span>
                    </button>
                    {group.slug !== target.slug && (
                      <a
                        aria-label={`View ${group.name}`}
                        className="px-4 py-2 text-primary text-xs transition-colors hover:text-primary/80"
                        data-artifact-link=""
                        href={artifactPath(group.slug)}
                      >
                        View
                      </a>
                    )}
                  </div>
                  {expanded && (
                    <div className="divide-y divide-border bg-sunken">
                      {entries}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* No results state */}
          {visibleCount === 0 && filtering && (
            <div className="px-4 py-6 text-center text-muted-foreground text-xs">
              No paths match the current filter
            </div>
          )}
        </section>
      </div>
    </Panel>
  );
};
