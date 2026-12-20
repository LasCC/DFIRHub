import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { HighlightedText } from "@/components/search/HighlightedText";
import { SearchFooter } from "@/components/search/SearchFooter";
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
import { useSigmaSearch } from "@/hooks/useSigmaSearch";
import { techniqueTags, techniqueId } from "@/lib/sigma/metadata";
import { loadSigmaRule, RESULT_LIMIT } from "@/lib/sigma/sigma-search";
import type { SigmaRuleEntry } from "@/lib/sigma/types";

interface SigmaSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (yaml: string) => void;
}

const LEVEL_COLORS: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-orange-500",
  medium: "bg-amber-500",
  low: "bg-blue-500",
};

const SUGGESTED_QUERIES = ["PowerShell", "LSASS", "T1059.001"];

function ruleSource(entry: SigmaRuleEntry) {
  const { product, category, service } = entry.logsource;
  return [product, category, service].filter(Boolean).join(" / ");
}

const RuleItem = ({
  entry,
  isLoading,
  onSelect,
  query,
}: {
  entry: SigmaRuleEntry;
  isLoading: boolean;
  onSelect: (entry: SigmaRuleEntry) => void;
  query: string;
}) => {
  const source = ruleSource(entry);
  const techniques = techniqueTags(entry.tags).map(techniqueId);
  const match = techniques.find(
    (id) => id.toLowerCase() === query.toLowerCase()
  );

  return (
    <CommandItem onSelect={() => onSelect(entry)} value={entry.id}>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          {isLoading && (
            <Loader2
              aria-label="Importing rule"
              className="size-4 shrink-0 text-console-accent motion-safe:animate-spin"
            />
          )}
          <span
            className="line-clamp-2 min-w-0 flex-1 wrap-anywhere font-medium"
            title={entry.title}
          >
            <HighlightedText query={query} text={entry.title} />
          </span>
          {!query && entry.date && (
            <time
              className="hidden shrink-0 text-muted-foreground text-xs tabular-nums sm:block lg:hidden"
              dateTime={entry.date}
            >
              {entry.date}
            </time>
          )}
        </div>
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <span className="inline-flex shrink-0 items-center gap-1.5 capitalize">
            <span
              aria-hidden="true"
              className={`size-1.5 rounded-full ${LEVEL_COLORS[entry.level] ?? "bg-muted-foreground"}`}
            />
            {entry.level}
          </span>
          {source && (
            <span className="truncate" title={source}>
              <span aria-hidden="true" className="mr-2">
                ·
              </span>
              <HighlightedText query={query} text={source} />
            </span>
          )}
          {techniques.length > 0 && (
            <span
              className="shrink-0 font-mono font-normal"
              title={techniques.join(", ")}
            >
              <span aria-hidden="true" className="mr-2">
                ·
              </span>
              {match ? (
                <mark className="bg-transparent text-console-accent">
                  {match}
                </mark>
              ) : (
                techniques[0]
              )}
            </span>
          )}
        </div>
        <p className="line-clamp-2 text-[13px] text-muted-foreground lg:hidden">
          {entry.description}
        </p>
      </div>
    </CommandItem>
  );
};

const RuleDetails = ({
  entry,
  query,
}: {
  entry: SigmaRuleEntry;
  query: string;
}) => {
  const techniques = techniqueTags(entry.tags).map(techniqueId);
  const fields = [
    ["Log source", ruleSource(entry)],
    ["ATT&CK", techniques.join(", ")],
    ["Status", entry.status],
    ["Created", entry.date],
    ["Author", entry.author],
  ];

  return (
    <section
      aria-label="Rule details"
      className="focus-ring scrollbar-thin fade-y fade-size-y-[1rem] hidden min-h-0 overflow-y-auto overscroll-contain border-overlay/10 border-l bg-overlay/[0.02] p-5 focus-visible:-outline-offset-2 lg:block"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll long descriptions.
      tabIndex={0}
    >
      <h3 className="wrap-anywhere font-semibold text-base leading-snug">
        {entry.title}
      </h3>
      <p className="mt-2 wrap-anywhere text-foreground/75 text-sm leading-normal">
        <HighlightedText query={query} text={entry.description} />
      </p>
      <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 border-overlay/10 border-t pt-4 text-[13px]">
        {fields.map(
          ([label, value]) =>
            value && (
              <div className="contents" key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="wrap-anywhere">{value}</dd>
              </div>
            )
        )}
      </dl>
    </section>
  );
};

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
    hasQuery,
    failed,
    retry,
    flushSearch,
  } = useSigmaSearch(open);
  const [activeId, setActiveId] = useState("");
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
    setActiveId("");
    setQuery(value);
  }

  async function handleSelect(entry: SigmaRuleEntry) {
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
  }

  const loadingId = selection?.status === "loading" ? selection.entry.id : null;
  const entries = index && !hasQuery ? index.newestRules : results;
  const activeRule =
    entries.find((entry) => entry.id === activeId) ?? entries[0];
  const noResults = index && hasQuery && !entries.length;
  const count =
    results.length === RESULT_LIMIT
      ? `Top ${RESULT_LIMIT} rules`
      : `${results.length} ${results.length === 1 ? "rule" : "rules"}`;
  const heading = hasQuery ? count : "Newest rules";

  return (
    <CommandDialog
      className="lg:max-w-[56rem]"
      label="Search SigmaHQ rules"
      onSelectionChange={setActiveId}
      selectedValue={activeRule?.id ?? activeId}
      onOpenChange={changeOpen}
      open={open}
    >
      <CommandInput
        ref={searchInputRef}
        onValueChange={changeQuery}
        placeholder="Search SigmaHQ rules…"
        value={query}
      />
      {(failed || selection?.status === "failed") && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-overlay/10 px-4 py-3 text-sm"
        >
          <span className="line-clamp-2 wrap-anywhere">
            {failed
              ? "Could not load the Sigma index."
              : `Could not load “${selection?.entry.title}”.`}
          </span>
          <button
            type="button"
            className="focus-ring shrink-0 rounded-sm text-console-accent hover:underline"
            onClick={() => {
              searchInputRef.current?.focus();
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

      <div
        className={
          activeRule
            ? "grid min-h-0 lg:h-[31rem] lg:grid-cols-[1.15fr_1fr] lg:grid-rows-[minmax(0,1fr)]"
            : "grid min-h-0"
        }
      >
        <CommandList
          aria-busy={!index && !failed}
          className="lg:max-h-none"
          label="SigmaHQ rules"
        >
          {!index && !failed && (
            <CommandLoading label="Loading SigmaHQ rules…" />
          )}
          {noResults && (
            <>
              <CommandEmpty title={`No rules for “${query.trim()}”`}>
                <p>Try a rule name, log source or MITRE technique ID.</p>
              </CommandEmpty>
              <CommandSuggestions
                onSelect={changeQuery}
                suggestions={SUGGESTED_QUERIES}
              />
            </>
          )}

          {index && entries.length > 0 && (
            <CommandGroup
              heading={
                <span className="flex items-center justify-between">
                  <span>{heading}</span>
                  {!hasQuery && (
                    <span className="font-normal tabular-nums">
                      {index.ruleCount.toLocaleString()} rules
                    </span>
                  )}
                </span>
              }
            >
              {entries.map((entry) => (
                <RuleItem
                  entry={entry}
                  isLoading={loadingId === entry.id}
                  key={entry.id}
                  onSelect={handleSelect}
                  query={query.trim()}
                />
              ))}
            </CommandGroup>
          )}
        </CommandList>
        {activeRule && (
          <RuleDetails
            entry={activeRule}
            key={activeRule.id}
            query={query.trim()}
          />
        )}
      </div>
      <output className="sr-only">{activeRule ? heading : ""}</output>
      {!failed && (
        <SearchFooter
          primaryActionLabel={
            noResults ? "Search" : activeRule ? "Import rule" : ""
          }
          onAction={() =>
            activeRule ? handleSelect(activeRule) : changeQuery(activeId)
          }
        />
      )}
    </CommandDialog>
  );
};
