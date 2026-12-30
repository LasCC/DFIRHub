import { useEffect, useState } from "react";

import { announce } from "@/lib/announce";
import { applicationIconForPath } from "@/lib/applicationIcons";
import { recentArtifacts, clearRecentArtifacts } from "@/lib/recentReferences";
import { isSearchHitKind } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";
import { stripHtmlExtension } from "@/lib/routes";

const BOOKMARK_PREFIX = "dfirhub-bookmark:";
const CHANGE = "dfirhub:library";
const REFERENCE =
  /^\/(?:artifact|registry|eventlogs|linux|containers|kubernetes|cloud|ai-framework)\/[\w-]+(?:\/[\w-]+)?$/u;

function isReference(url: string) {
  return (
    REFERENCE.test(url) &&
    (!url.startsWith("/ai-framework/") || !!applicationIconForPath(url))
  );
}
function readBookmarks(): string[] {
  try {
    return Object.keys(window.localStorage)
      .filter((key) => key.startsWith(BOOKMARK_PREFIX))
      .map((key) => key.slice(BOOKMARK_PREFIX.length))
      .filter(isReference);
  } catch {
    return [];
  }
}

function refreshLibrary() {
  window.dispatchEvent(new Event(CHANGE));
}

export function clearHistory() {
  if (!clearRecentArtifacts()) {
    return false;
  }
  refreshLibrary();
  return true;
}

// Each reference has its own entry so tabs saving different pages can't
// overwrite one another. Only the canonical path is needed for lookup.
export function toggleBookmark(url: string) {
  const key = BOOKMARK_PREFIX + url;
  try {
    const saved = window.localStorage.getItem(key) !== null;
    if (saved) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, "1");
    }
    refreshLibrary();
    announce(
      saved
        ? "Removed from saved references"
        : "Reference saved in this browser"
    );
    return true;
  } catch {
    announce("Browser storage unavailable");
    return false;
  }
}

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(CHANGE, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(CHANGE, update);
  };
}

export function useLibraryState() {
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [recent, setRecent] = useState<SearchSummary[]>([]);
  const [view, setView] = useState<string | null>(null);
  useEffect(() => {
    const update = () => {
      setBookmarks(readBookmarks());
      setRecent(recentArtifacts().filter((item) => isReference(item.url)));
      setView(new URLSearchParams(location.search).get("view"));
    };
    update();
    const unsubscribe = subscribe(update);
    document.addEventListener("astro:page-load", update);
    return () => {
      unsubscribe();
      document.removeEventListener("astro:page-load", update);
    };
  }, []);
  return { bookmarks, recent, view };
}

export function installReferenceActions() {
  document.addEventListener("astro:page-load", () => {
    const button = document.querySelector<HTMLButtonElement>(
      "[data-save-reference]"
    );
    if (!button) {
      return;
    }
    const {
      category,
      location: referenceLocation,
      kind,
      title,
    } = button.dataset;
    const label = button.querySelector("span");
    if (!(label && category && title && isSearchHitKind(kind))) {
      return;
    }
    const url = stripHtmlExtension(location.pathname).replace(/\/$/u, "");
    const preview = document.querySelector<HTMLElement>(
      '[data-pagefind-meta^="preview:"]'
    );
    recentArtifacts({
      category,
      description: preview?.dataset.pagefindMeta?.slice("preview:".length),
      location: referenceLocation,
      kind,
      title,
      url,
    });
    refreshLibrary();

    const update = () => {
      const active = readBookmarks().includes(url);
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute(
        "aria-label",
        active ? "Remove saved reference" : "Save reference"
      );
      label.textContent = active ? "Saved" : "Save";
    };
    update();
    button.onclick = () => {
      if (!toggleBookmark(url)) {
        label.textContent = "Storage unavailable";
      }
    };
    document.addEventListener("astro:before-swap", subscribe(update), {
      once: true,
    });
  });
}
