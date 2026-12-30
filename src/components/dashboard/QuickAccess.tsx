import {
  ChevronDown,
  ChevronUp,
  PencilLine,
  X,
  Pin,
  ArrowUpRight,
} from "lucide-react";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage } from "@/lib/applicationIcons";
import { categoryTint } from "@/lib/categoryArtwork";
import type { Reference } from "@/lib/dashboard";
import type { getActivities } from "@/lib/homepage";
import { RESULT_KINDS } from "@/lib/references";
import { DASHBOARD_PATH } from "@/lib/routes";
import type { getSiteCounts } from "@/lib/siteCounts";

import { sourceCards, resolveCards } from "./AccessCards";
import type { Shortcut } from "./AccessCards";
import { useDirectory } from "./useDirectory";

const DEFAULT_SLOTS = 6;
const PINS = "dfirhub-quick-links";
const VISIBILITY = "dfirhub-quick";

function Editor({
  cards,
  defaults,
  saved,
  onClose,
  apply,
}: {
  cards: Shortcut[];
  defaults: Shortcut[];
  saved: Shortcut[];
  onClose: () => void;
  apply: (next: string[]) => void;
}) {
  const dialog = useModalDialog(onClose);
  const [draft, setDraft] = useState(cards);
  const choose = (index: number, url: string) => {
    const next = [...draft];
    const current = next.findIndex(({ href }) => href === url);
    const choice = [...defaults, ...saved].find(({ href }) => href === url);
    if (!choice) {
      return;
    }
    if (current !== -1) {
      next[current] = draft[index];
    }
    next[index] = choice;
    setDraft(next);
  };
  return (
    <dialog
      aria-labelledby="edit-access"
      closedby="any"
      ref={dialog}
      className="shortcut-editor scrollbar-thin"
    >
      <header>
        <h2 id="edit-access">Customize quick access</h2>
        <button
          type="button"
          className="chrome-action"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </header>
      <p>
        Choose an activity, a library section or a saved reference for each
        shortcut.
      </p>
      <ol>
        {draft.map(({ href, source, name }, index) => (
          <li key={index}>
            <img
              src={referenceImage(href, source, draft[index].activity)}
              alt=""
              width="26"
              height="26"
            />
            <div className="directory-picker">
              <select
                aria-label={`Shortcut ${index + 1}`}
                value={href}
                onChange={(e) => choose(index, e.target.value)}
              >
                <optgroup label="Activities">
                  {defaults
                    .filter((item) => item.activity)
                    .map((item) => (
                      <option value={item.href} key={item.href}>
                        {item.name}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Sources and tools">
                  {defaults
                    .filter((item) => !item.activity)
                    .map((item) => (
                      <option value={item.href} key={item.href}>
                        {item.name}
                      </option>
                    ))}
                </optgroup>
                {saved.length > 0 && (
                  <optgroup label="Saved references">
                    {saved.map((item) => (
                      <option value={item.href} key={item.href}>
                        {item.name} in {item.caption}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </div>
            <button
              type="button"
              className="chrome-action"
              aria-label={`Move ${name} up`}
              disabled={index === 0}
              onClick={() => choose(index, draft[index - 1].href)}
            >
              <ChevronUp size={16} />
            </button>
            <button
              type="button"
              className="chrome-action"
              aria-label={`Move ${name} down`}
              disabled={index === draft.length - 1}
              onClick={() => choose(index, draft[index + 1].href)}
            >
              <ChevronDown size={16} />
            </button>
          </li>
        ))}
      </ol>
      <footer>
        <button
          className="chrome-action"
          type="button"
          onClick={() => setDraft(defaults.slice(0, DEFAULT_SLOTS))}
        >
          Reset to defaults
        </button>
        <button type="button" className="panel-action" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="panel-action panel-action-primary"
          onClick={() => apply(draft.map((item) => item.href))}
        >
          Apply
        </button>
      </footer>
    </dialog>
  );
}

export function QuickAccess({
  rows,
  counts,
  bookmarks,
  activities,
  active,
  onActivity,
}: {
  activities: ReturnType<typeof getActivities>;
  active: string;
  onActivity: (id: string) => void;
  rows: Reference[];
  counts: ReturnType<typeof getSiteCounts>;
  bookmarks: string[];
}) {
  const customize = useRef<HTMLButtonElement>(null);
  const close = () => {
    setEditing(false);
    requestAnimationFrame(() =>
      customize.current?.focus({ preventScroll: true })
    );
  };
  const [order, setOrder] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState(false);
  // An unpinned bookmark outside the first page only matters in the editor.
  const directory = useDirectory(
    bookmarks.some(
      (url) =>
        (editing || (visible && order.includes(url))) &&
        !rows.some((row) => row.url === url)
    )
  );
  const defaults: Shortcut[] = [
    ...activities.map(({ icon, topic, question }) => ({
      href: `${DASHBOARD_PATH}?activity=${icon}`,
      activity: icon,
      name: topic,
      caption: question,
      source: "artifacts",
    })),
    ...sourceCards(counts),
  ];
  const saved = useMemo(
    () =>
      (directory.rows ?? rows)
        .filter(({ url }) => bookmarks.includes(url))
        .map(({ url, name, kind, category }) => ({
          href: url,
          name,
          source: RESULT_KINDS[kind].nav,
          caption: category,
        })),
    [directory.rows, rows, bookmarks]
  );
  // Existing custom layouts can contain all nine of the original shortcuts.
  const cards = resolveCards(
    order,
    defaults,
    saved,
    Math.max(DEFAULT_SLOTS, Math.min(order.length, 9))
  );
  useEffect(() => {
    const sync = () => {
      try {
        setVisible(localStorage.getItem(VISIBILITY) !== "closed");
        const stored: unknown = JSON.parse(localStorage.getItem(PINS) ?? "[]");
        if (Array.isArray(stored)) {
          setOrder(stored.filter((value) => typeof value === "string"));
        }
      } catch {
        /* Storage is optional. */
      }
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const apply = (next: string[]) => {
    setOrder(next);
    setVisible(true);
    close();
    try {
      localStorage.setItem(PINS, JSON.stringify(next));
      localStorage.setItem(VISIBILITY, "open");
      setError(false);
    } catch {
      setError(true);
    }
  };
  return (
    <section className="quick-access" aria-labelledby="quick-title">
      <div className="access-heading">
        <h2 id="quick-title">
          <button
            type="button"
            aria-expanded={visible}
            aria-controls="shortcuts"
            onClick={() => {
              setVisible(!visible);
              try {
                localStorage.setItem(VISIBILITY, visible ? "closed" : "open");
              } catch {
                /* Keep the current view until navigation. */
              }
            }}
          >
            <Pin aria-hidden="true" size={15} />
            Quick access <ChevronDown aria-hidden="true" size={14} />
          </button>
        </h2>
        <button
          ref={customize}
          className="chrome-action edit-shortcuts"
          title="Customize quick access"
          aria-label="Customize"
          type="button"
          aria-haspopup="dialog"
          onClick={() => setEditing(true)}
        >
          <PencilLine size={14} aria-hidden="true" /> <span>Customize</span>
        </button>
      </div>
      {error && (
        <p role="alert" className="directory-error">
          Storage unavailable. These shortcuts will reset when you leave.
        </p>
      )}
      {directory.pending && (
        <output className={editing ? "directory-message" : "sr-only"}>
          Loading saved shortcuts…
        </output>
      )}
      {directory.failed && (
        <div role="alert" className="directory-message">
          Couldn’t load saved shortcuts.
          <button
            type="button"
            className="panel-action"
            onClick={directory.handleRetry}
          >
            Try again
          </button>
          {editing && (
            <button type="button" className="panel-action" onClick={close}>
              Cancel
            </button>
          )}
        </div>
      )}
      <div id="shortcuts" className="fade-x" hidden={!visible}>
        {cards.map(({ href, name, activity, source, caption }) => {
          const content = (
            <>
              <img
                src={referenceImage(href, source, activity)}
                alt=""
                width="40"
                height="40"
              />
              <span>{name}</span>
            </>
          );
          return activity ? (
            <button
              type="button"
              className="access-card"
              key={href}
              title={caption}
              aria-pressed={active === activity}
              style={{ "--tint": categoryTint(activity) } as CSSProperties}
              onClick={() => onActivity(active === activity ? "" : activity)}
            >
              {content}
            </button>
          ) : (
            <a
              key={href}
              href={href}
              className="access-card"
              title={name}
              style={{ "--tint": `var(--${source})` } as CSSProperties}
            >
              {content}
              <ArrowUpRight aria-hidden="true" size={14} />
            </a>
          );
        })}
      </div>
      {editing && !directory.pending && !directory.failed && (
        <Editor
          cards={cards}
          defaults={defaults}
          saved={saved}
          apply={apply}
          onClose={close}
        />
      )}
    </section>
  );
}
