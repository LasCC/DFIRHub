import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SearchFooter } from "@/components/search/SearchFooter";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSuggestions,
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
    className="text-sm"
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
  const {
    query,
    setQuery,
    results,
    index,
    pending,
    hasQuery,
    failed,
    retry,
    flushSearch,
  } = useSigmaSearch(open);
  const [selection, setSelection] = useState<{
    entry: SigmaRuleEntry;
    status: "loading" | "failed";
  } | null>(null);
  const request = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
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
    searchInputRef.current?.focus();
    cancelSelection();
    setQuery(value);
  }

  const handleSelect = async (entry: SigmaRuleEntry) => {
    flushSearch();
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
    <CommandDialog
      label="Search SigmaHQ rules"
      onOpenChange={changeOpen}
      open={open}
    >
      <CommandInput
        readOnly={!index}
        ref={searchInputRef}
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

      {index && !hasQuery && (
        <CommandSuggestions
          onSelect={changeQuery}
          suggestions={POPULAR_SEARCHES}
        />
      )}

      <CommandList
        aria-busy={(!index && !failed) || pending}
        className="max-h-[400px]"
        label="SigmaHQ rules"
      >
        {((!index && !failed) || pending) && (
          <div className="py-8 text-center text-muted-foreground text-sm">
            <output className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {pending ? "Searching…" : "Loading Sigma index…"}
            </output>
          </div>
        )}

        {index && hasQuery && !pending && results.length === 0 && (
          <CommandEmpty className="flex flex-col items-center gap-2 px-5 py-10 text-center wrap-anywhere">
            <output className="font-medium">
              No rules for &ldquo;{query}&rdquo;
            </output>
            <p className="text-muted-foreground text-sm">
              Try a rule name or a MITRE technique ID.
            </p>
          </CommandEmpty>
        )}

        {index && !hasQuery && index.newestRules.length > 0 && (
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

      {index && (hasQuery ? results : index.newestRules).length > 0 && (
        <SearchFooter primaryActionLabel="Import rule" />
      )}
    </CommandDialog>
  );
};
