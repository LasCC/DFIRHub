import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Clock3,
  Copy,
  Library,
  Link2,
  ListFilter,
  Search,
  X,
} from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { announce } from "@/lib/announce";
import { referenceImage } from "@/lib/applicationIcons";
import type { Reference } from "@/lib/dashboard";
import { DASHBOARD_PATH } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";
import type { getSiteCounts } from "@/lib/siteCounts";

import {
  refreshLibrary,
  toggleBookmark,
  useLibraryState,
} from "../layout/referenceActions";
import { isSearchHitKind, RESULT_KINDS } from "../search/searchResult";
import { clearRecentArtifacts } from "../search/useRecentArtifacts";
import {
  filterDirectory,
  initialQuery,
  parseQuery,
  updateDirectoryUrl,
} from "./directory";
import type { DirectoryQuery, SortColumn } from "./directory";
import { QuickAccess } from "./QuickAccess";

const PAGE_SIZE = 10;
const kinds = {
  Artifact: { label: "Artifact", field: "path" },
  Registry: { label: "Registry", field: "key" },
  EventLog: { label: "Event log", field: "log file" },
  Collection: { label: "Collection", field: "collection link" },
};

const headings: [SortColumn, string][] = [
  ["name", "Reference"],
  ["kind", "Type"],
  ["category", "Category"],
  ["location", "Location or contents"],
];

function Pager({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (next: number) => void;
}) {
  const pages = Math.ceil(total / PAGE_SIZE);
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  const buttons = new Set([1, start, start + 1, start + 2, pages]);
  return (
    <div className="directory-footer">
      <span>
        {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of{" "}
        {total.toLocaleString("en-US")}
      </span>
      {pages > 1 && (
        <nav aria-label="Reference pages">
          <button
            type="button"
            disabled={page === 1}
            aria-label="Previous page"
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          {[...buttons]
            .filter((n) => n <= pages)
            .map((n) => (
              <Fragment key={n}>
                {n > 1 && !buttons.has(n - 1) && (
                  <span aria-hidden="true">…</span>
                )}
                <button
                  type="button"
                  aria-label={`Page ${n}`}
                  aria-current={page === n ? "page" : undefined}
                  onClick={() => onPage(n)}
                >
                  {n}
                </button>
              </Fragment>
            ))}
          <button
            type="button"
            disabled={page === pages}
            aria-label="Next page"
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </nav>
      )}
    </div>
  );
}

export function ReferenceTable({
  rows,
  counts,
}: {
  rows: Reference[];
  counts: ReturnType<typeof getSiteCounts>;
}) {
  const { bookmarks, recent, view } = useLibraryState();
  const [query, setQuery] = useState(initialQuery);
  const [expanded, setExpanded] = useState("");
  const [error, setError] = useState("");
  const [copied, markCopied] = useCopyFeedbackKeyed<string>(1500);
  const input = useRef<HTMLInputElement>(null);
  const table = useRef<HTMLElement>(null);

  useEffect(() => {
    const update = () =>
      setQuery(parseQuery(new URLSearchParams(location.search)));
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const sourceRows = useMemo(() => {
    if (view === "saved") {
      return rows.filter(({ url }) => bookmarks.includes(url));
    }
    if (view === "recent") {
      const byUrl = new Map(rows.map((row) => [row.url, row]));
      return recent.flatMap(({ url }) => byUrl.get(url) ?? []);
    }
    return rows;
  }, [rows, view, recent, bookmarks]);
  const hits = useMemo(
    () => filterDirectory(sourceRows, query),
    [sourceRows, query]
  );
  const page = Math.min(
    query.page,
    Math.max(1, Math.ceil(hits.length / PAGE_SIZE))
  );
  const visible = hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const change = (patch: Partial<DirectoryQuery>) => {
    const next = { ...query, page: 1, ...patch };
    setExpanded("");
    setError("");
    setQuery(next);
    updateDirectoryUrl(next);
  };
  const sortBy = (key: SortColumn) => {
    change({
      sort:
        query.sort === key ? `-${key}` : query.sort === `-${key}` ? "" : key,
    });
  };
  const firstItem = () =>
    table.current?.querySelector<HTMLAnchorElement>("[data-artifact-link]");
  const goToPage = (next: number) => {
    change({ page: next });
    requestAnimationFrame(() => {
      if (
        (table.current?.getBoundingClientRect().top ?? 0) <
        (document.querySelector(".workspace-bar")?.clientHeight ?? 0)
      ) {
        table.current?.scrollIntoView({ block: "start" });
      }
      firstItem()?.focus({ preventScroll: true });
    });
  };
  const copy = async (item: Reference) => {
    try {
      await navigator.clipboard.writeText(
        item.kind === "Collection"
          ? new URL(item.url, SITE_URL).href
          : item.location
      );
      markCopied(item.url);
      setError("");
      announce("Copied to clipboard");
    } catch {
      setExpanded(item.url);
      setError(
        "Clipboard unavailable. Select the text in the expanded row to copy it."
      );
    }
  };
  const clear = () => {
    if (clearRecentArtifacts()) {
      refreshLibrary();
      announce("Recent references cleared");
      change(initialQuery);
    } else {
      setError(
        "Browser storage unavailable. Could not clear recent references."
      );
    }
  };
  const TitleIcon =
    view === "recent" ? Clock3 : view === "saved" ? Bookmark : Library;
  const title =
    view === "recent"
      ? "Recently viewed"
      : view === "saved"
        ? "Saved references"
        : "Reference library";

  return (
    <>
      <QuickAccess rows={rows} counts={counts} bookmarks={bookmarks} />
      <section
        aria-labelledby="directory-title"
        className="directory"
        ref={table}
      >
        <div className="directory-tools">
          <h2 id="directory-title">
            <span className="section-symbol">
              <TitleIcon aria-hidden="true" size={17} />
            </span>
            {title}
            <span aria-live="polite" className="result-count">
              {hits.length.toLocaleString("en-US")}
            </span>
          </h2>
          {view === "recent" && sourceRows.length > 0 && (
            <button className="clear-history" onClick={clear} type="button">
              Clear history
            </button>
          )}
          <div className="directory-controls">
            <div className="directory-input">
              <Search size={16} aria-hidden="true" />
              <input
                ref={input}
                type="search"
                data-search-input
                aria-label="Filter references"
                value={query.q}
                placeholder="Find a reference…"
                spellCheck="false"
                autoComplete="off"
                onChange={(e) => change({ q: e.target.value })}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) {
                    return;
                  }
                  if (e.key === "ArrowDown" || e.key === "Enter") {
                    e.preventDefault();
                    const first = firstItem();
                    if (e.key === "Enter") {
                      first?.click();
                    } else {
                      first?.focus();
                    }
                  } else if (e.key === "Escape" && query.q) {
                    e.preventDefault();
                    e.stopPropagation();
                    change({ q: "" });
                  }
                }}
              />
              {query.q ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    change({ q: "" });
                    input.current?.focus();
                  }}
                >
                  <X size={14} />
                </button>
              ) : (
                <kbd aria-hidden="true" className="kbd">
                  /
                </kbd>
              )}
            </div>
            <div className="directory-picker">
              <ListFilter aria-hidden="true" size={16} />
              <select
                aria-label="Filter by reference type"
                value={query.type}
                onChange={(e) => {
                  const type = e.target.value;
                  change({ type: isSearchHitKind(type) ? type : "" });
                }}
              >
                <option value="">All types</option>
                {Object.entries(RESULT_KINDS).map(([key, { label }]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" size={13} />
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className="directory-error">
            {error}
          </p>
        )}
        <div className="directory-list">
          <table aria-labelledby="directory-title">
            <thead>
              <tr>
                {headings.map(([key, name]) => {
                  const order =
                    query.sort === key
                      ? "ascending"
                      : query.sort === `-${key}`
                        ? "descending"
                        : undefined;
                  const Icon =
                    order === "ascending"
                      ? ArrowUp
                      : order === "descending"
                        ? ArrowDown
                        : ChevronsUpDown;
                  return (
                    <th
                      key={key}
                      className={`col-${key}`}
                      scope="col"
                      aria-sort={order}
                    >
                      <button type="button" onClick={() => sortBy(key)}>
                        {name} <Icon aria-hidden="true" size={13} />
                      </button>
                    </th>
                  );
                })}
                <th className="col-actions" scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => {
                const { url, name, category, location, kind, description } =
                  row;
                const { label, field } = kinds[kind];
                const icon = RESULT_KINDS[kind].nav;
                const saved = bookmarks.includes(url);
                const open = expanded === url;
                const copyLabel = copied === url ? "Copied" : `Copy ${field}`;
                const saveLabel = saved ? "Remove bookmark" : "Save";
                return (
                  <Fragment key={url}>
                    <tr className="directory-row" data-expanded={open}>
                      <td className="col-name">
                        <div>
                          <button
                            className="expand-row"
                            type="button"
                            aria-expanded={open}
                            aria-controls={
                              open ? `preview-${index}` : undefined
                            }
                            aria-label={`Preview ${name}`}
                            onClick={() => setExpanded(open ? "" : url)}
                          >
                            <ChevronRight aria-hidden="true" size={15} />
                          </button>
                          <a
                            href={url}
                            data-artifact-link
                            title={name}
                            onKeyDown={(e) => {
                              if (
                                e.key === "ArrowDown" ||
                                e.key === "ArrowUp"
                              ) {
                                e.preventDefault();
                                const links =
                                  table.current?.querySelectorAll<HTMLAnchorElement>(
                                    "[data-artifact-link]"
                                  );
                                if (e.key === "ArrowUp" && !index) {
                                  input.current?.focus();
                                } else {
                                  links?.[
                                    index + (e.key === "ArrowUp" ? -1 : 1)
                                  ]?.focus();
                                }
                              } else if (
                                e.key === "ArrowRight" ||
                                e.key === "ArrowLeft"
                              ) {
                                e.preventDefault();
                                setExpanded(e.key === "ArrowRight" ? url : "");
                              }
                            }}
                          >
                            <img
                              alt=""
                              src={referenceImage(
                                url,
                                icon,
                                row.artworkCategory ?? category
                              )}
                              width="23"
                              height="23"
                            />
                            <span>
                              {name}
                              <small>
                                {label} · {category}
                              </small>
                            </span>
                          </a>
                        </div>
                      </td>
                      <td className="col-kind">
                        <span>
                          <i style={{ background: `var(--${icon})` }} />
                          {label}
                        </span>
                      </td>
                      <td className="col-category" title={category}>
                        {category}
                      </td>
                      <td className="col-location" title={location}>
                        <code>{location}</code>
                      </td>
                      <td className="col-actions">
                        <div>
                          {location && (
                            <button
                              type="button"
                              title={copyLabel}
                              aria-label={`${copyLabel} for ${name}`}
                              onClick={() => copy(row)}
                            >
                              {copied === url ? (
                                <Check size={16} className="copied" />
                              ) : kind === "Collection" ? (
                                <Link2 size={15} />
                              ) : (
                                <Copy size={15} />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            title={saveLabel}
                            aria-label={`${saveLabel} ${name}`}
                            aria-pressed={saved}
                            onClick={() =>
                              setError(
                                toggleBookmark(url)
                                  ? ""
                                  : "Browser storage unavailable. Could not update your bookmarks."
                              )
                            }
                          >
                            <Bookmark
                              size={16}
                              fill={saved ? "currentColor" : "none"}
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="directory-preview" id={`preview-${index}`}>
                        <td colSpan={5}>
                          <div>
                            {description && <p>{description}</p>}
                            {location && (
                              <code>
                                {kind === "Collection" && "Includes "}
                                {location}
                              </code>
                            )}
                            {kind === "Collection" && error && (
                              <code>{new URL(url, SITE_URL).href}</code>
                            )}
                            <a href={url}>
                              Open {name}{" "}
                              <ArrowUpRight aria-hidden="true" size={14} />
                            </a>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {visible.length ? (
            <Pager page={page} total={hits.length} onPage={goToPage} />
          ) : (
            <output className="directory-empty">
              {sourceRows.length ? (
                <>
                  <span>No references match these filters.</span>
                  <button
                    type="button"
                    onClick={() => {
                      change(initialQuery);
                      input.current?.focus();
                    }}
                  >
                    Reset filters
                  </button>
                </>
              ) : (
                <>
                  <TitleIcon size={28} aria-hidden="true" />
                  <span>
                    {view === "saved"
                      ? "Use the bookmark button on a reference to save it in this browser."
                      : "Your last five references will appear here as you browse."}
                  </span>
                  <a href={DASHBOARD_PATH}>Browse all references</a>
                </>
              )}
            </output>
          )}
        </div>
      </section>
    </>
  );
}
