import { navigate } from "astro:transitions/client";

import { createSearchTracker, trackSearchUnavailable } from "@/lib/analytics";
import { referenceImage } from "@/lib/applicationIcons";
import type { HomeSearchItem } from "@/lib/homeSearch";
import { RESULT_KINDS } from "@/lib/references";
import { locationLink } from "@/lib/windowsPath";

import { loadLookupIndex, lookupKind, searchLookupIndex } from "./lookupIndex";
import { splitByQueryTerms } from "./querySegments";

const MAX_SUGGESTIONS = 8;

function find<T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string
) {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing home search element: ${selector}`);
  }
  return element;
}

function highlight(node: HTMLElement, text: string, query: string) {
  node.title = text;
  for (const part of splitByQueryTerms(text, query)) {
    if (part.isMatch) {
      const mark = document.createElement("mark");
      mark.className = "bg-transparent font-semibold text-console-accent";
      mark.textContent = part.text;
      node.append(mark);
    } else {
      node.append(part.text);
    }
  }
}

export function bindHomeSearch(input: HTMLInputElement) {
  const form = input.form;
  if (!form) {
    return;
  }
  const button = find<HTMLButtonElement>(form, "button");
  const template = find<HTMLTemplateElement>(form, "template");
  const popup = find(template.content, "#home-search-results");
  const unavailable = find(popup, "output");
  const empty = find(popup, "p");
  const options = find(popup, "#home-search-options");
  const row = find<HTMLAnchorElement>(options, "a");
  const tracking = createSearchTracker("home");
  let index: HomeSearchItem[] | null | undefined;
  let loading = false;
  let lastQuery = "";
  let results: ReturnType<typeof searchLookupIndex> = [];
  let active = -1;

  // Keep the search field and the first few rows together above a phone keyboard.
  const viewport = window.visualViewport;
  function fitSuggestions() {
    if (!popup.isConnected || input !== document.activeElement) {
      return;
    }
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? window.innerHeight);
    const bounds = popup.getBoundingClientRect();
    const delta = Math.min(
      input.getBoundingClientRect().top - top - 80,
      bounds.top + Math.min(bounds.height, 180) - bottom + 12
    );
    if (delta > 0) {
      window.scrollBy({ top: delta, behavior: "instant" });
    }
  }

  function close() {
    popup.remove();
    input.ariaExpanded = "false";
    input.removeAttribute("aria-controls");
    input.removeAttribute("aria-activedescendant");
  }

  function select(position: number) {
    options.children[active]?.setAttribute("aria-selected", "false");
    active = position;
    const selected = options.children[position];
    if (selected) {
      selected.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", selected.id);
    } else {
      input.removeAttribute("aria-activedescendant");
    }
    const target = results[Math.max(position, 0)];
    button.disabled = !target;
    button.ariaLabel = target ? `Open ${target.n}` : "Open result";
  }

  function render(query: string) {
    const matches = index && query ? searchLookupIndex(index, query) : [];
    tracking.schedule(query, matches.length);
    results = matches.slice(0, MAX_SUGGESTIONS);
    options.replaceChildren(
      ...results.map((item, position) => {
        const link = row.cloneNode(true) as HTMLAnchorElement;
        link.id = `home-search-option-${position}`;
        link.href = locationLink(item.h, item.pathFilter);
        link.onmousedown = (event) => event.preventDefault();
        link.onmousemove = () => {
          if (position !== active) {
            select(position);
          }
        };
        link.onclick = () => tracking.select(item.h);
        find<HTMLImageElement>(link, "img").src = referenceImage(
          item.h,
          RESULT_KINDS[lookupKind(item)].nav,
          item.detail?.category
        );
        highlight(find(link, "[data-name]"), item.n, query);
        find(link, "[data-kind]").textContent = item.k;
        const path = find(link, "[data-path]");
        if (item.w) {
          highlight(path, item.w, query);
        } else {
          path.remove();
        }
        return link;
      })
    );
    select(-1);
    find(empty, "span").textContent = query;
    popup.replaceChildren(results.length ? options : empty);
  }

  const update = async () => {
    if (loading) {
      return;
    }
    if (!index) {
      loading = true;
      const items = await loadLookupIndex();
      loading = false;
      if (!input.isConnected) {
        return;
      }
      if (!items && index !== null) {
        trackSearchUnavailable("home");
      }
      index = items;
    }
    // Read the live field even if the user typed while the index was loading.
    const query = input.value.trim();
    if (index && query !== lastQuery) {
      render(query);
      lastQuery = query;
    } else if (index) {
      select(active);
    } else {
      popup.replaceChildren(unavailable);
    }
    if (!query || input !== document.activeElement) {
      close();
      return;
    }
    input.ariaExpanded = "true";
    if (results.length) {
      input.setAttribute("aria-controls", options.id);
    } else {
      input.removeAttribute("aria-controls");
    }
    if (!popup.isConnected) {
      form.append(popup);
      fitSuggestions();
    }
  };

  function openResult() {
    const item = results[Math.max(active, 0)];
    tracking.select(item.h);
    navigate(locationLink(item.h, item.pathFilter));
  }

  input.onfocus = update;
  input.oninput = update;
  input.onblur = close;
  input.onkeydown = (event) => {
    if (event.isComposing) {
      return;
    }
    if (event.key === "Escape") {
      close();
    } else if (
      results.length &&
      (event.key === "ArrowDown" || event.key === "ArrowUp")
    ) {
      event.preventDefault();
      const next =
        event.key === "ArrowDown"
          ? (active + 1) % results.length
          : active > 0
            ? active - 1
            : results.length - 1;
      select(next);
      options.children[next].scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && popup.isConnected && results.length) {
      event.preventDefault();
      openResult();
    }
  };
  button.onmousedown = (event) => event.preventDefault();
  button.onclick = openResult;
  form.onsubmit = () => {
    tracking.flush();
    close();
  };
  viewport?.addEventListener("resize", fitSuggestions);
  document.addEventListener(
    "astro:before-swap",
    () => {
      viewport?.removeEventListener("resize", fitSuggestions);
      tracking.cancel();
    },
    { once: true }
  );
  update();
}
