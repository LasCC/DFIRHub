import {
  Check,
  ChevronRight,
  Copy,
  ListFilter,
  Rows3,
  Search,
  X,
} from "lucide-react";
import { Fragment } from "react";

import type { KapeTargetEntry } from "../../lib/kapeEntries";
import { isPerUserEntry, pathParts } from "../../lib/kapeEntries";
import { artifactPath } from "../../lib/routes";
import { Panel } from "../ui/Panel";

import "./paths.css";

interface PathBrowserProps {
  target: { name: string; slug: string; isCompound: boolean };
  groups: { name: string; slug: string; entries: KapeTargetEntry[] }[];
}

// Fold each directory and its separator into one text node. Large collections
// contain thousands of paths, most of them inside closed disclosures.
function PathText({ entry }: { entry: KapeTargetEntry }) {
  const { directory, mask } = pathParts(entry.path, entry.fileMask);
  const parts = directory.match(/[^\\/]+[\\/]?|[\\/]/gu) ?? [];
  const last = parts.findLastIndex(
    (part) => !/^(?:[a-z]:|%[^%]+%|[\\/])/iu.test(part)
  );
  return (
    <code>
      {parts.map((part, index) => {
        const color = part.startsWith("%")
          ? "envvar"
          : index === last
            ? "folder"
            : undefined;
        return (
          <Fragment key={index}>
            {color ? <span className={color}>{part}</span> : part}
            <wbr />
          </Fragment>
        );
      })}
      {mask && <span className="mask">{mask}</span>}
    </code>
  );
}

function categoryOf(entry: KapeTargetEntry) {
  return entry.category || "File";
}

function PathEntry({
  entry,
  owner,
}: {
  entry: KapeTargetEntry;
  owner: string;
}) {
  const distinct =
    entry.name && entry.name.toLowerCase() !== owner.toLowerCase();

  return (
    <button
      className="path-entry"
      data-type={categoryOf(entry)}
      data-copy-label="Path"
      type="button"
    >
      <span className="sr-only">Copy path: </span>
      <span>
        <PathText entry={entry} />
        {distinct && (
          <span className="path-name" hidden={!!entry.comment}>
            {entry.name}
          </span>
        )}
        {entry.comment && <p>{entry.comment}</p>}
      </span>
      <svg aria-hidden="true" width="14" height="14">
        <use className="copy-icon-idle" href="#path-copy" />
        <use className="copy-icon-done" href="#path-check" />
      </svg>
    </button>
  );
}

function PathControls({ types }: { types: string[] }) {
  return (
    <>
      <div className="detail-search">
        <Search aria-hidden="true" size={15} />
        <input
          aria-label="Filter paths"
          placeholder="Filter paths"
          spellCheck={false}
          type="search"
        />
        <button
          type="button"
          className="clear-paths"
          aria-label="Clear path filters"
          title="Clear path filters"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <label className="panel-action" title="Compact paths">
        <input
          className="sr-only"
          type="checkbox"
          name="compact"
          aria-label="Compact paths"
        />
        <Rows3 aria-hidden="true" size={14} />
        <span className="max-sm:sr-only">Compact</span>
      </label>
      {types.length > 1 && (
        <>
          <label className="panel-action path-types-toggle">
            <input
              className="sr-only"
              type="checkbox"
              name="show-types"
              aria-controls="path-types"
              aria-label="Show path types"
            />
            <ListFilter aria-hidden="true" size={14} />
            <span>Types</span>
            <span className="type-count" />
          </label>
          <fieldset
            aria-label="Path types"
            className="scrollbar-thin max-h-44 min-w-0 basis-full flex-wrap gap-1.5 overflow-y-auto py-1"
            id="path-types"
          >
            {types.map((type) => (
              <label
                className="cursor-pointer rounded-md border border-border px-2 py-1 text-muted-foreground text-xs hover:text-foreground has-checked:border-primary has-checked:bg-primary/10 has-checked:text-console-accent"
                key={type}
              >
                <input className="sr-only" type="checkbox" value={type} />
                {type}
              </label>
            ))}
          </fieldset>
        </>
      )}
    </>
  );
}

export function PathBrowser({ target, groups }: PathBrowserProps) {
  const entries = groups.flatMap((group) => group.entries);
  if (!entries.length) {
    return (
      <Panel headingId="paths-heading" title="Paths on disk">
        <p className="p-6 text-center text-muted-foreground text-sm">
          No file paths defined for this target
        </p>
      </Panel>
    );
  }
  const types = [...new Set(entries.map(categoryOf))].toSorted();
  return (
    <Panel
      className={`path-browser ${entries.length <= 5 ? "short-list" : ""}`}
      actions={
        <button
          aria-label="Copy all paths to clipboard"
          className="panel-action focus-ring copy-paths"
          type="button"
          data-copy-kind="all"
          data-copy-label="All paths"
        >
          <span className="copy-action-idle">
            <Copy aria-hidden="true" size={13} />
            Copy <span data-copy-count>all</span>
          </span>
          <span className="copy-action-done">
            <Check aria-hidden="true" size={13} />
            Copied
          </span>
        </button>
      }
      footer={
        entries.some(isPerUserEntry)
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
            {entries.length}
          </span>
        </>
      }
      toolbar={<PathControls types={types} />}
    >
      <svg className="absolute size-0" aria-hidden="true">
        <defs>
          <Copy id="path-copy" size={14} />
          <Check id="path-check" size={14} />
        </defs>
      </svg>
      <div className="scroll-frame" data-evidence-frame="">
        <section
          className="scroll-viewport evidence-rows"
          data-scroll-focus=""
          aria-label="Evidence locations"
        >
          <div className="divide-y divide-border">
            {groups.map(({ name, slug, entries: items }, index) => {
              const rows = items.map((entry, i) => (
                <PathEntry entry={entry} key={i} owner={name} />
              ));
              if (!target.isCompound) {
                return rows;
              }
              return (
                <div
                  key={slug}
                  className="path-group relative"
                  data-group={name}
                >
                  <details open={index === 0}>
                    <summary className="focus-ring cursor-pointer list-none bg-overlay/[0.02] py-2.5 pr-16 pl-4 text-left font-medium text-sm transition-colors hover:bg-overlay/[0.04] [&::-webkit-details-marker]:hidden">
                      <ChevronRight
                        aria-hidden="true"
                        className="mr-1.5 inline-block h-3.5 w-3.5 align-middle text-(--detail-color) transition-transform"
                      />
                      {name}
                      <span className="ml-2 whitespace-nowrap text-muted-foreground text-xs">
                        {items.length} {items.length === 1 ? "path" : "paths"}
                      </span>
                    </summary>
                    <div className="divide-y divide-border bg-sunken">
                      {rows}
                    </div>
                  </details>
                  {slug !== target.slug && (
                    <a
                      aria-label={`View ${name}`}
                      className="absolute top-0 right-0 px-4 py-3 text-primary text-xs transition-colors hover:text-primary/80"
                      data-artifact-link=""
                      href={artifactPath(slug)}
                    >
                      View
                    </a>
                  )}
                </div>
              );
            })}
          </div>
          <p
            hidden
            className="px-4 py-6 text-center text-muted-foreground text-xs"
            data-no-paths=""
          >
            No paths match the current filter
          </p>
        </section>
      </div>
    </Panel>
  );
}
