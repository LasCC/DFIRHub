import {
  ArrowDown,
  ArrowUp,
  CornerDownLeft,
  Loader2,
  Search as SearchIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useSigmaSearch } from "@/hooks/useSigmaSearch";
import { techniqueTags, techniqueId } from "@/lib/sigma/metadata";
import { loadSigmaRule } from "@/lib/sigma/sigma-search";
import type { SigmaRuleEntry } from "@/lib/sigma/types";

interface SigmaSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (yaml: string) => void;
}

const LEVEL_COLORS: Record<string, string> = {
  critical: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-400",
  high: "border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  informational:
    "border-overlay/[0.12] bg-overlay/[0.06] text-muted-foreground",
  low: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  medium:
    "border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
};

const LevelBadge = ({ level }: { level: string }) => {
  const colors = LEVEL_COLORS[level] ?? LEVEL_COLORS.informational;
  return (
    <span
      className={`rounded border px-1.5 py-0.5 text-xs leading-none ${colors}`}
    >
      {level}
    </span>
  );
};

const LogsourceBadge = ({
  logsource,
}: {
  logsource: SigmaRuleEntry["logsource"];
}) => {
  const parts = [
    logsource.category,
    logsource.product,
    logsource.service,
  ].filter(Boolean);
  if (parts.length === 0) {
    return null;
  }

  return (
    <span className="rounded border border-overlay/[0.08] bg-overlay/[0.04] px-1.5 py-0.5 text-muted-foreground text-xs leading-none">
      {parts.join("/")}
    </span>
  );
};

const MitreTags = ({ tags }: { tags: string[] }) => {
  const mitre = techniqueTags(tags).slice(0, 3).map(techniqueId);

  if (mitre.length === 0) {
    return null;
  }

  return (
    <>
      {mitre.map((tag) => (
        <span
          className="rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 text-purple-700 text-xs leading-none dark:text-purple-400"
          key={tag}
        >
          {tag}
        </span>
      ))}
    </>
  );
};

// Common hunts, so an empty search still gives a place to start.
const POPULAR_SEARCHES = [
  "Mimikatz",
  "LSASS",
  "PowerShell",
  "Ransomware",
  "Cobalt Strike",
  "T1059.001",
];

const RuleItem = ({
  entry,
  isLoading,
  onSelect,
  showDate = false,
}: {
  entry: SigmaRuleEntry;
  isLoading: boolean;
  onSelect: (entry: SigmaRuleEntry) => void;
  showDate?: boolean;
}) => (
  <CommandItem
    className="group my-0.5 rounded-lg py-2.5 text-sm"
    onSelect={() => onSelect(entry)}
    value={entry.id}
  >
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center gap-2">
        {isLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        ) : null}
        <span className="flex-1 font-medium">{entry.title}</span>
        {showDate && entry.date && (
          <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
            {entry.date}
          </span>
        )}
      </div>
      {entry.description && (
        <p className="line-clamp-1 text-muted-foreground text-xs">
          {entry.description}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <LevelBadge level={entry.level} />
        <LogsourceBadge logsource={entry.logsource} />
        <MitreTags tags={entry.tags} />
      </div>
    </div>
  </CommandItem>
);

export const SigmaSearchDialog = ({
  open,
  onOpenChange,
  onSelect,
}: SigmaSearchDialogProps) => {
  const { query, setQuery, results, index, pending, hasQuery, failed, retry } =
    useSigmaSearch(open);
  const [selection, setSelection] = useState<{
    entry: SigmaRuleEntry;
    status: "loading" | "failed";
  } | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function cancelSelection() {
    request.current?.abort();
    setSelection(null);
  }

  function changeOpen(next: boolean) {
    if (!next) {
      cancelSelection();
    }
    onOpenChange(next);
  }

  function changeQuery(value: string) {
    cancelSelection();
    setQuery(value);
  }

  const handleSelect = async (entry: SigmaRuleEntry) => {
    request.current?.abort();
    const owner = new AbortController();
    request.current = owner;
    setSelection({ entry, status: "loading" });
    const yaml = await loadSigmaRule(entry.id).catch(() => null);
    if (owner.signal.aborted) {
      return;
    }
    if (!yaml) {
      setSelection({ entry, status: "failed" });
      return;
    }
    setSelection(null);
    onSelect(yaml);
  };

  const loadingId = selection?.status === "loading" ? selection.entry.id : null;
  const placeholder = index
    ? `Search ${index.ruleCount.toLocaleString()} Sigma rules...`
    : failed
      ? "Sigma index unavailable"
      : "Loading Sigma index…";

  return (
    <CommandDialog onOpenChange={changeOpen} open={open}>
      <CommandInput
        disabled={!index}
        onValueChange={changeQuery}
        placeholder={placeholder}
        value={query}
      />

      {(failed || selection?.status === "failed") && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-sm"
        >
          <span>
            {failed
              ? "Could not load the Sigma index."
              : `Could not load "${selection?.entry.title}".`}
          </span>
          <button
            type="button"
            className="panel-action focus-ring shrink-0"
            onClick={() => {
              if (failed) {
                retry();
              } else if (selection) {
                handleSelect(selection.entry);
              }
            }}
          >
            Retry
          </button>
        </div>
      )}

      <CommandList className="max-h-[400px]">
        {((!index && !failed) || pending) && (
          <div className="py-8 text-center text-muted-foreground text-sm">
            <output className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {pending ? "Searching…" : "Loading Sigma index…"}
            </output>
          </div>
        )}

        {index && hasQuery && !pending && results.length === 0 && (
          <CommandEmpty className="py-8 text-center text-muted-foreground text-sm">
            <div className="flex flex-col items-center gap-2">
              <SearchIcon className="h-8 w-8 text-muted-foreground/50" />
              <span>No rules found for "{query}"</span>
              <span className="text-muted-foreground text-xs">
                Try a different search term or MITRE technique ID
              </span>
            </div>
          </CommandEmpty>
        )}

        {index && !hasQuery && (
          <>
            <div className="px-3 pt-3 pb-1">
              <p className="mb-2 px-1 text-muted-foreground text-xs">
                Popular searches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_SEARCHES.map((term) => (
                  <button
                    className="focus-ring rounded-md border border-overlay/[0.08] bg-overlay/[0.03] px-2.5 py-1 text-foreground text-xs transition-colors hover:border-primary/40 hover:bg-primary/10"
                    key={term}
                    onClick={() => changeQuery(term)}
                    type="button"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
            {index.newestRules.length > 0 && (
              <CommandGroup heading="Newest in SigmaHQ">
                {index.newestRules.map((entry) => (
                  <RuleItem
                    entry={entry}
                    isLoading={loadingId === entry.id}
                    key={entry.id}
                    onSelect={handleSelect}
                    showDate
                  />
                ))}
              </CommandGroup>
            )}
          </>
        )}

        {results.length > 0 && (
          <CommandGroup
            heading={
              <span className="flex items-center gap-2 text-xs">
                <span>Results</span>
                <span className="font-medium text-primary">
                  ({results.length})
                </span>
              </span>
            }
          >
            {results.map((entry) => (
              <RuleItem
                entry={entry}
                isLoading={loadingId === entry.id}
                key={entry.id}
                onSelect={handleSelect}
              />
            ))}
          </CommandGroup>
        )}
      </CommandList>

      <div className="flex items-center justify-between border-overlay/[0.06] border-t bg-overlay/[0.02] px-4 py-2.5 text-muted-foreground text-xs">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5">
              <kbd className="kbd kbd-compact">
                <ArrowUp aria-hidden="true" className="h-2.5 w-2.5" />
                <span className="sr-only">Up</span>
              </kbd>
              <kbd className="kbd kbd-compact">
                <ArrowDown aria-hidden="true" className="h-2.5 w-2.5" />
                <span className="sr-only">Down</span>
              </kbd>
            </div>
            <span>Navigate</span>
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="kbd kbd-compact">
              <CornerDownLeft aria-hidden="true" className="h-2.5 w-2.5" />
              <span className="sr-only">Enter</span>
            </kbd>
            <span>Import</span>
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="kbd kbd-compact">esc</kbd>
            <span>Close</span>
          </span>
        </div>
        <div>SigmaHQ</div>
      </div>
    </CommandDialog>
  );
};
