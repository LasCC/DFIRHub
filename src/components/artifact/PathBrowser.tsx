import { Check, ChevronRight, Copy } from "lucide-react";
import { useMemo, useState } from "react";

import { useCopyFeedbackKeyed } from "../../hooks/useCopyFeedback";
import { trackCopyPath } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { getCategoryStyle } from "../../lib/categoryStyles";
import type { KapeTargetEntry } from "../../lib/kapeEntries";
import { joinPathAndMask, pathParts } from "../../lib/kapeEntries";
import { artifactPath } from "../../lib/routes";
import { Panel } from "../ui/Panel";

interface PathBrowserProps {
  target: { name: string; slug: string; isCompound: boolean };
  groups: { name: string; slug: string; entries: KapeTargetEntry[] }[];
}

// ─── Category → accent classes (rounded pill badges) ───
function getCategoryClasses(category: string): string {
  const style = getCategoryStyle(category);
  return `${style.bg} ${style.text} border-current/40`;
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
  drive: "text-foreground/70",
  separator: "text-foreground/40",
  envvar: "rounded-sm bg-cyan-500/10 px-0.5 text-cyan-700 dark:text-cyan-400",
  mask: "text-primary",
  dir: "text-foreground/80",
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
  return (entry.category || "file").toLowerCase();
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
    [entry.path, entry.name, entry.fileMask, entry.comment].some((text) =>
      text?.toLowerCase().includes(query)
    )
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
}

const PathEntry = ({ entry, copiedPath, onCopy, showName }: PathEntryProps) => {
  const fullPath = joinPathAndMask(entry.path, entry.fileMask);
  const isCopied = copiedPath === fullPath;
  const segments = useMemo(
    () => parsePathSegments(entry.path, entry.fileMask),
    [entry.path, entry.fileMask]
  );

  return (
    <button
      aria-label={`Copy path: ${fullPath}`}
      className="group relative flex w-full cursor-pointer items-start justify-between px-4 py-3 text-left transition-colors hover:z-10 hover:bg-primary/5"
      onClick={() => onCopy(fullPath)}
      type="button"
    >
      <div className="min-w-0 flex-1">
        {showName && (
          <div className="mb-1 font-medium text-sm leading-5">{entry.name}</div>
        )}
        <code className="block break-all font-mono text-[13px] leading-6">
          {segments.map((seg, index) => (
            <span className={SEGMENT_CLASSES[seg.type]} key={index}>
              {seg.text}
            </span>
          ))}
        </code>
        {entry.comment && (
          <p className="mt-1 text-muted-foreground text-xs">{entry.comment}</p>
        )}
      </div>
      <span
        className={`relative ml-2 shrink-0 rounded-md p-1.5 transition-[color,opacity] sm:ml-4 ${
          isCopied
            ? "text-primary"
            : "text-muted-foreground opacity-60 hover:text-foreground group-hover:opacity-100 group-focus-visible:opacity-100"
        }`}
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
  const [filter, setFilter] = useState("");
  const [activeCategories, setActiveCategories] = useState<Set<string>>(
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
  const filtering = Boolean(filter) || activeCategories.size > 0;
  // Filtered grouped paths for compound display
  const filteredGroups = useMemo(() => {
    if (!filtering) {
      return groups;
    }
    const query = filter.toLowerCase();
    return groups
      .map((group) => ({
        ...group,
        entries: group.entries.filter((entry) =>
          matchesEntry(entry, query, activeCategories)
        ),
      }))
      .filter((group) => group.entries.length > 0);
  }, [groups, filter, activeCategories, filtering]);

  const handleCopyPath = async (fullPath: string) => {
    if (await copyToClipboard(fullPath, "Path")) {
      triggerCopied(fullPath);
      trackCopyPath(fullPath, target.name);
    }
  };

  const handleCopyAll = async () => {
    const allPaths = pathEntries
      .map((e) => joinPathAndMask(e.path, e.fileMask))
      .join("\n");
    if (await copyToClipboard(allPaths, "All paths")) {
      triggerCopied("all");
    }
  };

  const showFilter = pathEntries.length > 5;
  const hasEnvironmentVariables = pathEntries.some((e) => e.path.includes("%"));
  const visibleCount = filteredGroups.reduce(
    (count, group) => count + group.entries.length,
    0
  );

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
      actions={
        <button
          aria-label="Copy all paths to clipboard"
          className="panel-action focus-ring"
          onClick={handleCopyAll}
          type="button"
        >
          {copiedPath === "all" ? "Copied" : "Copy all"}
        </button>
      }
      footer={
        hasEnvironmentVariables ? (
          <span>Paths use Windows environment variable syntax</span>
        ) : undefined
      }
      headingId="paths-heading"
      subtitle={
        <>
          <span className="font-medium text-foreground">
            {pathEntries.length}
          </span>{" "}
          path{pathEntries.length === 1 ? "" : "s"}
          {target.isCompound && (
            <>
              {" "}
              from{" "}
              <span className="font-medium text-foreground">
                {groups.length}
              </span>{" "}
              targets
            </>
          )}
        </>
      }
      title="Paths on disk"
      toolbar={
        showFilter ? (
          <>
            <input
              aria-label="Filter paths"
              className="h-8 min-w-48 flex-1 rounded-lg border border-border bg-background px-3 text-foreground text-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter paths"
              type="text"
              value={filter}
            />
            {uniqueCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-1">
                {uniqueCategories.map((cat) => (
                  <button
                    aria-pressed={activeCategories.has(cat)}
                    className={`inline-flex cursor-pointer items-center rounded-md border px-2 py-0.5 font-medium text-xs transition-opacity ${getCategoryClasses(cat)} ${
                      activeCategories.size > 0 && !activeCategories.has(cat)
                        ? "opacity-30"
                        : ""
                    }`}
                    key={cat}
                    onClick={() =>
                      setActiveCategories((previous) =>
                        toggleMember(previous, cat)
                      )
                    }
                    type="button"
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
            {filtering && (
              <span className="text-muted-foreground text-xs tabular-nums">
                {visibleCount} / {pathEntries.length}
              </span>
            )}
          </>
        ) : undefined
      }
    >
      {/* Paths List */}
      <div className="scrollbar-thin fade-y max-h-[480px] overflow-y-auto">
        <div className="divide-y divide-overlay/[0.04]">
          {filteredGroups.map((group) => {
            const expanded = expandedTargets.has(group.slug);
            const entries =
              (!target.isCompound || expanded) &&
              group.entries.map((entry, index) => (
                <PathEntry
                  copiedPath={copiedPath}
                  entry={entry}
                  key={index}
                  onCopy={handleCopyPath}
                  showName={isDistinctName(entry.name, group.name)}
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
                    className="focus-ring flex-1 px-4 py-2 text-left font-medium text-xs"
                    onClick={() =>
                      setExpandedTargets((previous) =>
                        toggleMember(previous, group.slug)
                      )
                    }
                    type="button"
                  >
                    <ChevronRight
                      aria-hidden="true"
                      className={`mr-1 inline-block h-3.5 w-3.5 align-middle text-primary transition-transform ${expanded ? "rotate-90" : ""}`}
                    />
                    {group.name}
                    <span className="ml-2 text-muted-foreground">
                      ({group.entries.length} path
                      {group.entries.length === 1 ? "" : "s"})
                    </span>
                  </button>
                  {group.slug !== target.slug && (
                    <a
                      className="px-4 py-2 text-primary text-xs transition-colors hover:text-primary/80"
                      href={artifactPath(group.slug)}
                    >
                      View
                    </a>
                  )}
                </div>
                {expanded && <div className="bg-sunken">{entries}</div>}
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
      </div>
    </Panel>
  );
};
