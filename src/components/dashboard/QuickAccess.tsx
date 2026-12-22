import {
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { useModalDialog } from "@/hooks/useModalDialog";
import { referenceImage } from "@/lib/applicationIcons";
import type { Reference } from "@/lib/dashboard";
import type { getSiteCounts } from "@/lib/siteCounts";

import { RESULT_KINDS } from "../search/searchResult";
import { AccessCards, sourceCards } from "./AccessCards";
import type { Shortcut } from "./AccessCards";

const PINS = "dfirhub-quick-links";
const VISIBILITY = "dfirhub-quick";

// Reconcile removed bookmarks and changes to the site navigation. Only links
// resolved from the current index can become shortcuts.
export function resolveCards(
  order: string[],
  defaults: Shortcut[],
  saved: Shortcut[]
) {
  const available = new Map(
    [...defaults, ...saved].map((item) => [item.href, item])
  );
  const urls = new Set([...order, ...defaults.map((item) => item.href)]);
  return [...urls]
    .flatMap((url) => available.get(url) ?? [])
    .slice(0, defaults.length);
}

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
      className="shortcut-editor animate-scale-in scrollbar-thin"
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
        Reorder shortcuts or replace them with references you’ve bookmarked in
        this browser.
      </p>
      <ol>
        {draft.map(({ href, source, name }, index) => (
          <li key={href}>
            <img
              src={referenceImage(href, source)}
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
                <optgroup label="Sources and tools">
                  {defaults.map((item) => (
                    <option value={item.href} key={item.href}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
                {saved.length > 0 && (
                  <optgroup label="Saved references">
                    {saved.map((item) => (
                      <option value={item.href} key={item.href}>
                        {item.name} · {item.caption}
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
          onClick={() => setDraft(defaults)}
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
}: {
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
  const defaults = sourceCards(counts);
  const saved = useMemo(
    () =>
      rows
        .filter(({ url }) => bookmarks.includes(url))
        .map(({ url, name, kind, category }) => ({
          href: url,
          name,
          source: RESULT_KINDS[kind].nav,
          caption: category,
        })),
    [rows, bookmarks]
  );
  const cards = resolveCards(order, defaults, saved);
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
            <span className="section-symbol">
              <Zap aria-hidden="true" size={16} />
            </span>
            Quick access <ChevronDown aria-hidden="true" size={16} />
          </button>
        </h2>
        <button
          ref={customize}
          className="panel-action edit-shortcuts"
          type="button"
          aria-haspopup="dialog"
          onClick={() => setEditing(true)}
        >
          <SlidersHorizontal size={14} aria-hidden="true" /> Customize
        </button>
      </div>
      {error && (
        <p role="alert" className="directory-error">
          Storage unavailable. These shortcuts will reset when you leave.
        </p>
      )}
      <div id="shortcuts" hidden={!visible}>
        <AccessCards cards={cards} />
      </div>
      {editing && (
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
