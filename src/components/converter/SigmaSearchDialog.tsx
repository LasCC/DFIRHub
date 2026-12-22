import {
  Activity,
  ChevronDown,
  Loader2,
  Monitor,
  RotateCcw,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CommandResults } from "@/components/search/CommandResults";
import { HighlightedText } from "@/components/search/HighlightedText";
import { SearchFooter } from "@/components/search/SearchFooter";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandLoading,
  CommandSuggestions,
} from "@/components/ui/command";
import { ConverterIcon } from "@/components/ui/ConverterIcon";
import { useSigmaSearch } from "@/hooks/useSigmaSearch";
import { techniqueTags, techniqueId } from "@/lib/sigma/metadata";
import { loadSigmaRule } from "@/lib/sigma/sigma-search";
import type { SigmaRuleEntry } from "@/lib/sigma/types";

interface SigmaSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (yaml: string) => void;
}

const SUGGESTED_QUERIES = ["PowerShell", "LSASS", "T1059.001"];

function Severity({ level }: { level: string }) {
  return (
    <span className="severity" data-level={level}>
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {level}
    </span>
  );
}

function RuleFilter({
  choices,
  value,
  label,
  onChange,
}: {
  choices: string[];
  value: string;
  label: "Platform" | "Severity";
  onChange: (value: string) => void;
}) {
  const Icon = label === "Platform" ? Monitor : Activity;
  return (
    <label className="rule-filter" data-active={Boolean(value)}>
      <Icon size={15} aria-hidden="true" />
      <span>{value.replaceAll("_", " ") || label}</span>
      <ChevronDown size={13} aria-hidden="true" />
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={!choices.length}
      >
        <option value="">
          All {label === "Platform" ? "platforms" : "severities"}
        </option>
        {choices.map((option) => (
          <option key={option} value={option}>
            {option.replaceAll("_", " ")}
          </option>
        ))}
      </select>
    </label>
  );
}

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
  const term = query.toLowerCase().replace("attack.", "");
  const match =
    term && techniques.find((id) => id.toLowerCase().startsWith(term));

  return (
    <CommandItem
      className="rule-result"
      onSelect={() => onSelect(entry)}
      value={entry.id}
    >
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
        </div>
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Severity level={entry.level} />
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
      </div>
    </CommandItem>
  );
};

const RuleDetails = ({
  entry,
  onSearch,
  query,
}: {
  entry: SigmaRuleEntry;
  onSearch: (term: string) => void;
  query: string;
}) => {
  const techniques = [...new Set(techniqueTags(entry.tags).map(techniqueId))];
  const fields = [
    ["Log source", ruleSource(entry)],

    ["Created", entry.date],
    ["Author", entry.author],
  ];

  return (
    <>
      <div className="inspect-heading">
        <span className="palette-icon">
          <ConverterIcon className="size-4" />
        </span>
        SigmaHQ
        <span className="rule-status" title="Publication status in SigmaHQ">
          {entry.status}
        </span>
      </div>
      <h3>{entry.title}</h3>
      <div className="inspect-meta">
        <Severity level={entry.level} />
        <span>Detection rule</span>
      </div>
      <p>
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
        {techniques.length > 0 && (
          <>
            <dt className="pt-1 text-muted-foreground">ATT&CK</dt>
            <dd className="flex flex-wrap gap-1.5">
              {techniques.map((id) => (
                <button
                  type="button"
                  className="focus-ring flex items-center gap-1.5 rounded-md border border-overlay/10 bg-card px-2 py-1 font-mono text-xs font-normal transition-colors hover:border-primary/40 hover:text-console-accent"
                  key={id}
                  title={`Find rules for ${id}`}
                  aria-label={`Find rules for ${id}`}
                  onClick={() => onSearch(id)}
                >
                  <Search aria-hidden="true" size={12} />
                  {id}
                </button>
              ))}
            </dd>
          </>
        )}
      </dl>
    </>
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
    results: entries,
    total,
    filters,
    setFilters,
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
  const filtered = Boolean(filters.product || filters.level);
  const changeFilters = (next: typeof filters) => {
    setFilters(next);
    changeQuery(query);
  };
  const resetFilters = () => changeFilters({ level: "", product: "" });
  const activeRule =
    entries.find((entry) => entry.id === activeId) ?? entries[0];
  const noResults = index && !entries.length;
  const count =
    total > entries.length
      ? `Top ${entries.length} of ${total.toLocaleString()} rules`
      : `${total} ${total === 1 ? "rule" : "rules"}`;
  const heading = index
    ? hasQuery
      ? count
      : `Newest rules · ${total.toLocaleString()}`
    : "SigmaHQ";

  return (
    <CommandDialog
      className="sigma-palette"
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
      {!failed && (
        <div className="rule-tools">
          <span className="rule-library">
            <ConverterIcon className="size-4" />
            SigmaHQ
          </span>
          <RuleFilter
            label="Platform"
            value={filters.product}
            choices={index?.products ?? []}
            onChange={(product) => changeFilters({ ...filters, product })}
          />
          <RuleFilter
            label="Severity"
            value={filters.level}
            choices={index?.levels ?? []}
            onChange={(level) => changeFilters({ ...filters, level })}
          />
          {filtered && (
            <button
              className="focus-ring rule-reset"
              type="button"
              aria-label="Reset filters"
              title="Reset filters"
              onClick={resetFilters}
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
          )}
          <div className="rule-ideas">
            {SUGGESTED_QUERIES.map((term) => (
              <button
                type="button"
                key={term}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => changeQuery(term)}
                className="focus-ring"
                aria-pressed={term === query}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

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

      <CommandResults
        input={searchInputRef}
        previewOnTap
        busy={!index && !failed}
        label="SigmaHQ rules"
        onSelect={setActiveId}
        values={entries.map((entry) => entry.id)}
        heading={heading}
        selection={activeRule?.id ?? activeId}
        previewLabel="Rule details"
        preview={
          activeRule && (
            <RuleDetails
              entry={activeRule}
              onSearch={changeQuery}
              query={query.trim()}
            />
          )
        }
      >
        {!index && !failed && <CommandLoading label="Loading SigmaHQ rules…" />}
        {noResults && (
          <>
            <CommandEmpty
              title={
                hasQuery
                  ? `No rules for “${query.trim()}”`
                  : "No matching rules"
              }
            >
              {filtered ? (
                <button
                  className="focus-ring underline"
                  type="button"
                  onClick={resetFilters}
                >
                  Search all platforms and severities
                </button>
              ) : (
                <p>Try a rule name, log source or MITRE technique ID.</p>
              )}
            </CommandEmpty>
            {!filtered && (
              <CommandSuggestions
                onSelect={changeQuery}
                suggestions={SUGGESTED_QUERIES}
              />
            )}
          </>
        )}
        {entries.length > 0 && (
          <CommandGroup>
            {entries.map((entry) => (
              <RuleItem
                entry={entry}
                key={entry.id}
                isLoading={loadingId === entry.id}
                onSelect={handleSelect}
                query={query.trim()}
              />
            ))}
          </CommandGroup>
        )}
      </CommandResults>
      {!failed && (
        <SearchFooter
          ruleId={activeRule?.id}
          onCopied={flushSearch}
          primaryActionLabel={
            noResults && !filtered
              ? "Search"
              : activeRule
                ? loadingId
                  ? "Importing…"
                  : "Import rule"
                : ""
          }
          onAction={() =>
            activeRule ? handleSelect(activeRule) : changeQuery(activeId)
          }
        />
      )}
    </CommandDialog>
  );
};
