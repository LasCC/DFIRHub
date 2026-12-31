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
  Copy,
  Link2,
  ListFilter,
  Search,
  X,
  Trash2,
} from "lucide-react";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useLibraryState } from "@/hooks/useLibraryState";
import { announce } from "@/lib/announce";
import { referenceImage } from "@/lib/applicationIcons";
import type { Reference } from "@/lib/dashboard";
import type { getActivities } from "@/lib/homepage";
import { isSearchHitKind, RESULT_KINDS } from "@/lib/references";
import { DASHBOARD_PATH } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";
import type { getSiteCounts } from "@/lib/siteCounts";
import { locationLink } from "@/lib/windowsPath";

import { clearHistory, toggleBookmark } from "../reference/library";
import { observeTableFrame } from "../ui/tableFrame";
import {
  filterDirectory,
  initialQuery,
  needsDirectory,
  PAGE_SIZE,
  parseQuery,
  updateDirectoryUrl,
} from "./directory";
import type { DirectoryQuery, SortColumn } from "./directory";
import { QuickAccess } from "./QuickAccess";
import { useDirectory } from "./useDirectory";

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
  if (pages <= 1) {
    return null;
  }
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  const buttons = new Set([1, start, start + 1, start + 2, pages]);
  return (
    <div className="directory-footer">
      <span>
        Rows {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}
      </span>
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
    </div>
  );
}

export function ReferenceTable({
  initialRows,
  total,
  counts,
  activities,
}: {
  initialRows: Reference[];
  total: number;
  activities: ReturnType<typeof getActivities>;
  counts: ReturnType<typeof getSiteCounts>;
}) {
  const { bookmarks, recent, view } = useLibraryState();
  const [query, setQuery] = useState(initialQuery);
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState("");
  const [error, setError] = useState("");
  const [copied, markCopied] = useCopyFeedbackKeyed<string>(1500);
  const input = useRef<HTMLInputElement>(null);
  const typePicker = useRef<HTMLSelectElement>(null);
  const table = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLElement>(null);
  const nextAction = useRef<"page" | "open" | "focus" | "">("");
  const restoreTop = useRef(0);
  const personal = view === "saved" || view === "recent";
  const activity = personal
    ? undefined
    : activities.find(({ icon }) => icon === query.activity);
  const urls =
    view === "saved"
      ? bookmarks
      : view === "recent"
        ? recent.map(({ url }) => url)
        : activity?.links.map(({ href }) => href);
  const directory = useDirectory(
    initialRows.length < total && needsDirectory(initialRows, query, urls)
  );
  const rows = directory.rows ?? initialRows;
  const waiting = directory.pending || directory.failed;

  useEffect(() => {
    const update = (event?: PopStateEvent) => {
      const current = parseQuery(new URLSearchParams(location.search));
      const position = history.state?.dashboardPosition;
      restoreTop.current = position?.href === location.href ? position.top : 0;
      nextAction.current = "";
      // Preserve changes made to the server-rendered controls before hydration.
      const q = input.current?.value;
      const type = typePicker.current?.value;
      if (
        !event &&
        ((q && q !== current.q) ||
          (isSearchHitKind(type) && type !== current.type))
      ) {
        current.q = q || current.q;
        if (isSearchHitKind(type)) {
          current.type = type;
        }
        current.page = 1;
        restoreTop.current = 0;
        updateDirectoryUrl(current);
      }
      if (input.current) {
        input.current.value = current.q;
      }
      setQuery(current);
      setReady(true);
    };
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const sourceRows = useMemo(() => {
    if (view === "saved") {
      return rows.filter(({ url }) => bookmarks.includes(url));
    }
    if (view !== "recent" && !activity) {
      return rows;
    }
    const byUrl = new Map(rows.map((row) => [row.url, row]));
    if (!activity) {
      return recent.flatMap(({ url }) => byUrl.get(url) ?? []);
    }
    return activity.links.flatMap(({ href, clue }) => {
      const row = byUrl.get(href);
      return row ? [{ ...row, description: clue }] : [];
    });
  }, [rows, view, recent, bookmarks, activity]);
  const hits = useMemo(
    () => (waiting ? [] : filterDirectory(sourceRows, query)),
    [sourceRows, query, waiting]
  );
  const count = !directory.rows && !urls ? total : hits.length;
  const page = Math.min(query.page, Math.max(1, Math.ceil(count / PAGE_SIZE)));
  const visible = hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const change = (patch: Partial<DirectoryQuery>) => {
    const next = { ...query, page: 1, ...patch };
    nextAction.current = "";
    restoreTop.current = 0;
    if (input.current && input.current.value !== next.q) {
      input.current.value = next.q;
    }
    if (viewport.current) {
      viewport.current.scrollTop = 0;
    }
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
  const rememberPosition = () => {
    const dashboardPosition = {
      href: location.href,
      top: viewport.current?.scrollTop ?? 0,
    };
    history.replaceState({ ...history.state, dashboardPosition }, "");
  };
  const goToPage = (next: number) => {
    change({ page: next });
    nextAction.current = "page";
  };
  // Wait for the requested results before moving focus or restoring Back.
  useLayoutEffect(() => {
    if (!ready || directory.pending) {
      return;
    }
    const action = nextAction.current;
    nextAction.current = "";
    if (directory.failed) {
      return;
    }
    if (restoreTop.current && viewport.current) {
      viewport.current.scrollTop = restoreTop.current;
      restoreTop.current = 0;
    }
    if (action === "page") {
      if (
        (table.current?.getBoundingClientRect().top ?? 0) <
        (document.querySelector(".workspace-bar")?.clientHeight ?? 0)
      ) {
        table.current?.scrollIntoView({ block: "start" });
      }
      firstItem()?.focus({ preventScroll: true });
    } else if (action && document.activeElement === input.current) {
      if (action === "open") {
        firstItem()?.click();
      } else {
        firstItem()?.focus();
      }
    }
  });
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
    if (clearHistory()) {
      announce("Recent references cleared");
      change(initialQuery);
    } else {
      setError(
        "Browser storage unavailable. Could not clear recent references."
      );
    }
  };
  const emptyLibrary = personal && !waiting && !sourceRows.length;
  const savedView = view === "saved";
  const title = savedView
    ? "Saved references"
    : view === "recent"
      ? "Recently viewed"
      : "Reference library";

  return (
    <section
      aria-labelledby="directory-title"
      className="directory"
      ref={table}
      data-ready={ready}
    >
      <h1 id="directory-title">
        <span className="library-name">{title}</span>
        {!ready && (
          <>
            <span className="pending-name" data-name="saved">
              Saved references
            </span>
            <span className="pending-name" data-name="recent">
              Recently viewed
            </span>
          </>
        )}
        {!emptyLibrary && !waiting && (
          <span aria-live="polite" className="result-count">
            {count.toLocaleString("en-US")}
          </span>
        )}
      </h1>
      {!ready && (
        <output className="library-pending">Loading references…</output>
      )}
      {!ready && (
        <div className="directory-static">
          <p>
            This table shows the first {initialRows.length} references. Browse
            the complete lists by topic below. Search, filters and pagination
            require JavaScript.
          </p>
          <p>
            Turn on JavaScript to see the references you bookmarked in Saved and
            the last five you opened in Recent. Both lists stay in this browser.
          </p>
          <nav aria-label="All reference catalogs">
            {Object.values(RESULT_KINDS).map(({ path, label }) => (
              <a key={path} href={path}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      )}
      {emptyLibrary ? (
        <div className="personal-empty">
          <img
            className="empty-art"
            src={savedView ? "/library/saved.webp" : "/library/recent.webp"}
            alt=""
            width="174"
            height="116"
          />
          <h2>
            {savedView
              ? "No saved references yet"
              : "No recently viewed references"}
          </h2>
          <p>
            {savedView
              ? "Use the bookmark button on a reference to save it in this browser."
              : "Your last five references will appear here as you browse."}
          </p>
          <a
            className="panel-action panel-action-primary"
            href={DASHBOARD_PATH}
          >
            Browse all references <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      ) : (
        <>
          <div className="directory-tools">
            <div className="directory-input">
              <Search size={19} aria-hidden="true" />
              <input
                ref={input}
                type="search"
                data-search-input
                aria-label="Filter references"
                defaultValue={query.q}
                placeholder={
                  savedView
                    ? "Search saved references"
                    : view === "recent"
                      ? "Search recent references"
                      : "Search by name, path, event ID or keyword"
                }
                spellCheck="false"
                autoComplete="off"
                onInput={(e) => change({ q: e.currentTarget.value })}
                onBlur={() => {
                  if (nextAction.current !== "page") {
                    nextAction.current = "";
                  }
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) {
                    return;
                  }
                  if (e.key === "ArrowDown" || e.key === "Enter") {
                    e.preventDefault();
                    if (directory.pending) {
                      nextAction.current = e.key === "Enter" ? "open" : "focus";
                      return;
                    }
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
                ref={typePicker}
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
            {view === "recent" && (
              <button
                className="clear-history chrome-action"
                onClick={clear}
                type="button"
                aria-label="Clear history"
                title="Clear history"
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>Clear history</span>
              </button>
            )}
          </div>
          {!personal && (
            <QuickAccess
              rows={rows}
              counts={counts}
              bookmarks={bookmarks}
              activities={activities}
              active={query.activity}
              onActivity={(id) => change({ activity: id })}
            />
          )}
          {activity && (
            <div className="directory-activity">
              <div>
                <h2>{activity.question}</h2>
                <p>{activity.note}</p>
              </div>
              <button
                type="button"
                className="panel-action"
                onClick={() => change({ activity: "" })}
              >
                <X size={14} aria-hidden="true" /> All references
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="directory-error">
              {error}
            </p>
          )}
          <div className="directory-list">
            {directory.pending && (
              <output className="directory-empty">Loading references…</output>
            )}
            {directory.failed && (
              <div role="alert" className="directory-empty">
                Couldn’t load the full reference library.
                <button type="button" onClick={directory.handleRetry}>
                  Try again
                </button>
                <a href={DASHBOARD_PATH}>Browse the first page</a>
              </div>
            )}
            {visible.length > 0 && (
              <div className="scroll-frame" ref={observeTableFrame}>
                <section
                  className="scroll-viewport"
                  ref={viewport}
                  aria-label="Reference results"
                  data-scroll-focus
                >
                  <table aria-labelledby="directory-title">
                    <thead data-scroll-heading>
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
                              <span className="directory-static">{name}</span>
                              <button
                                type="button"
                                disabled={!ready}
                                onClick={() => sortBy(key)}
                              >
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
                        const {
                          url,
                          name,
                          category,
                          location,
                          kind,
                          description,
                        } = row;
                        const {
                          singular: label,
                          nav: icon,
                          locationLabel,
                        } = RESULT_KINDS[kind];
                        const field =
                          kind === "Collection"
                            ? "collection link"
                            : locationLabel;
                        const saved = bookmarks.includes(url);
                        const href = locationLink(url, row.pathFilter);
                        const open = expanded === url;
                        const copyLabel =
                          copied === url ? "Copied" : `Copy ${field}`;
                        const saveLabel = saved ? "Remove bookmark" : "Save";
                        return (
                          <Fragment key={url}>
                            <tr
                              className="directory-row"
                              data-expanded={open}
                              style={
                                { "--tint": `var(--${icon})` } as CSSProperties
                              }
                            >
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
                                    <ChevronRight
                                      aria-hidden="true"
                                      size={15}
                                    />
                                  </button>
                                  <a
                                    href={href}
                                    data-artifact-link
                                    data-full-path={
                                      kind !== "Collection" && location
                                        ? location
                                        : undefined
                                    }
                                    title={name}
                                    onClick={rememberPosition}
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
                                            index +
                                              (e.key === "ArrowUp" ? -1 : 1)
                                          ]?.focus();
                                        }
                                      } else if (
                                        e.key === "ArrowRight" ||
                                        e.key === "ArrowLeft"
                                      ) {
                                        e.preventDefault();
                                        setExpanded(
                                          e.key === "ArrowRight" ? url : ""
                                        );
                                      }
                                    }}
                                  >
                                    <img
                                      alt=""
                                      src={referenceImage(
                                        url,
                                        icon,
                                        row.artworkCategory === "task-list"
                                          ? undefined
                                          : (row.artworkCategory ?? category)
                                      )}
                                      width="23"
                                      height="23"
                                      loading="lazy"
                                      decoding="async"
                                    />
                                    <span>
                                      {name}
                                      <small>
                                        {label} in {category}
                                      </small>
                                    </span>
                                  </a>
                                </div>
                              </td>
                              <td className="col-kind">
                                <span>
                                  <i />
                                  {label}
                                </span>
                              </td>
                              <td className="col-category" title={category}>
                                {category}
                              </td>
                              <td className="col-location">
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
                              <tr
                                className="directory-preview"
                                id={`preview-${index}`}
                              >
                                <td colSpan={5}>
                                  <div>
                                    {location && (
                                      <code>
                                        {kind === "Collection" && "Includes "}
                                        {location}
                                      </code>
                                    )}
                                    {kind === "Collection" && error && (
                                      <code>{new URL(url, SITE_URL).href}</code>
                                    )}
                                    {description && <p>{description}</p>}
                                    <a href={href} onClick={rememberPosition}>
                                      Open {name}{" "}
                                      <ArrowUpRight
                                        aria-hidden="true"
                                        size={14}
                                      />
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
                </section>
              </div>
            )}
            {visible.length > 0 && (
              <Pager page={page} total={count} onPage={goToPage} />
            )}
            {!waiting && !visible.length && (
              <output className="directory-empty">
                <Search size={25} aria-hidden="true" />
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
              </output>
            )}
          </div>
        </>
      )}
    </section>
  );
}
