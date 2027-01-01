import "../copy/copy";
import {
  createSearchTracker,
  trackCategoryFilterUsed,
} from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { CATALOG_CATEGORY_CHANGE } from "../../lib/navigation";
import {
  ARTIFACTS_PATH,
  CATEGORY_QUERY_PARAM,
  COLLECTIONS_PATH,
  PROVIDER_QUERY_PARAM,
  SEARCH_QUERY_PARAM,
  searchListPath,
} from "../../lib/routes";
import {
  locationLink,
  matchLocation,
  shortenWindowsPath,
} from "../../lib/windowsPath";
import { observeTableFrame } from "../ui/tableFrame";
import { catalogMatches } from "./catalogMatches";
import { scenarios } from "./scenarios";

function find<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string
) {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing catalog element: ${selector}`);
  }
  return element;
}

// Let only the folders shrink before the file name. Keep the text intact
// for sorting, copying and assistive technology.
function showLocation(cell: HTMLElement, location: string) {
  const end = location.length - 2;
  const split = Math.max(
    0,
    location.lastIndexOf("\\", end),
    location.lastIndexOf("/", end)
  );
  if (!split) {
    if (cell.textContent !== location) {
      cell.textContent = location;
    }
    return;
  }
  const folders = document.createElement("span");
  folders.textContent = location.slice(0, split);
  const file = document.createElement("span");
  const name = document.createElement("bdi");
  name.dir = "ltr";
  name.textContent = location.slice(split);
  file.append(name);
  cell.replaceChildren(folders, file);
}

function readRows(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLLIElement>("li[data-slug]")].map(
    (row) => {
      const link = find<HTMLAnchorElement>(row, "[data-artifact-link]");
      const name = find(row, ".entry-name").textContent.trim();
      const path = find(link, ".entry-path").textContent;
      const location =
        link.dataset.fullPath === "" ? path : link.dataset.fullPath;
      const category = row.parentElement?.dataset.categoryLabel;
      const detail = find(link, ".entry-detail").textContent.trim();
      const paths = [location ?? "", ...(row.dataset.paths?.split("\n") ?? [])];
      const windows = link.pathname.startsWith("/artifact/");
      return {
        windows,
        row,
        link,
        location,
        category: row.parentElement?.dataset.category,
        provider: row.dataset.provider,
        eventId: row.dataset.eventId,
        name: name.toLowerCase(),
        search: [
          name,
          row.dataset.slug,
          category,
          detail === category ? undefined : detail,
          link.querySelector(".entry-summary")?.textContent,
          location ? undefined : path,
          row.dataset.search,
          link.querySelector(".caption")?.textContent,
          ...paths,
          ...(windows ? paths.map(shortenWindowsPath) : []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        slug: row.dataset.slug,
      };
    }
  );
}

type Rows = ReturnType<typeof readRows>;

// A lookup for a second key or file should preview and copy that match.
// Only Windows targets accept a filter in the destination URL.
function firstMatchingLocation(query: string, primary: string, rest: string) {
  const needle = query.toLowerCase();
  if (primary.toLowerCase().includes(needle)) {
    return;
  }
  const location = rest
    .split("\n")
    .find((path) => path.toLowerCase().includes(needle));
  return location ? { location, pathFilter: undefined } : undefined;
}

// Keep native, labelled buttons in the tab order for every location. Only
// the icons and filename formatting need to wait until a row nears the screen.
function locationActions(results: HTMLElement, signal: AbortSignal) {
  const template =
    results.querySelector<HTMLTemplateElement>("[data-path-toggle]")?.content;
  if (!template) {
    return;
  }
  const previewButton = find(template, ".path-toggle");
  const copyButton = find(template, ".location-copy");
  const previewIcon = find<SVGSVGElement>(previewButton, "svg");
  const copyIcon = find(copyButton, ".copy-icon");
  let observer: IntersectionObserver | undefined;

  function decorate(row: Element) {
    const preview = row.querySelector(".path-toggle");
    if (!preview || preview.firstElementChild) {
      return;
    }
    observer?.unobserve(row);
    preview.append(previewIcon.cloneNode(true));
    find(row, ".location-copy").append(copyIcon.cloneNode(true));
    const cell = find(row, ".entry-path");
    if (!cell.firstElementChild) {
      showLocation(cell, cell.textContent);
    }
  }

  if ("IntersectionObserver" in window) {
    const viewport = find(results, ".scroll-viewport");
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            decorate(entry.target);
          }
        }
      },
      { root: viewport, rootMargin: "600px 0px" }
    );
    // Keyboard navigation can jump straight to the last row before a scroll
    // has delivered its intersections.
    viewport.addEventListener(
      "focusin",
      ({ target }) => {
        const row = target instanceof Element && target.closest("li");
        if (row) {
          decorate(row);
        }
      },
      { signal }
    );
    signal.addEventListener("abort", () => observer?.disconnect(), {
      once: true,
    });
  }

  function add(row: HTMLLIElement, link: HTMLAnchorElement, location: string) {
    link.dataset.fullPath = location;
    const title = row.dataset.eventId
      ? `${find(link, ".entry-detail").textContent.trim()} event ${row.dataset.eventId}`
      : find(link, ".entry-name").textContent.trim();
    const preview = previewButton.cloneNode(false) as HTMLButtonElement;
    const copy = copyButton.cloneNode(false) as HTMLButtonElement;
    preview.setAttribute(
      "aria-label",
      `Preview ${row.dataset.eventId ? "log file" : "full path"} for ${title}`
    );
    copy.setAttribute(
      "aria-label",
      `Copy ${copy.dataset.copyLabel} for ${title}`
    );
    copy.dataset.copy = location;
    row.append(preview, copy);
    if (observer) {
      observer.observe(row);
    } else {
      decorate(row);
    }
    return copy;
  }

  return { add, decorate };
}

// The copied value always follows the displayed match, including before
// the observer has decorated an offscreen row.
function prepareLocations(
  matches: Rows,
  query: string,
  actions: ReturnType<typeof locationActions>
) {
  const restore: (() => void)[] = [];
  if (!actions) {
    return restore;
  }
  for (const { row, link, name, location, windows } of matches) {
    if (!location) {
      continue;
    }
    const copy =
      row.querySelector<HTMLButtonElement>(".location-copy") ??
      actions.add(row, link, location);
    if (!query || !row.dataset.paths) {
      continue;
    }
    const match = windows
      ? matchLocation(name, query, location, row.dataset.paths)
      : firstMatchingLocation(query, location, row.dataset.paths);
    if (!match) {
      continue;
    }
    const cell = find(link, ".entry-path");
    const display = (path: string) =>
      showLocation(cell, windows ? shortenWindowsPath(path) : path);
    const href = link.pathname;
    link.href = locationLink(href, match.pathFilter);
    link.dataset.fullPath = match.location;
    delete copy.dataset.copied;
    copy.dataset.copy = match.location;
    display(match.location);
    restore.push(() => {
      link.href = href;
      link.dataset.fullPath = location;
      delete copy.dataset.copied;
      copy.dataset.copy = location;
      display(location);
    });
  }
  return restore;
}

function revealStart(root: HTMLElement) {
  find(root, ".scroll-viewport").scrollTop = 0;
  // A sticky toolbar can also be used from the bottom of the category grid.
  if (root.getBoundingClientRect().top < 0) {
    root.scrollIntoView({ behavior: "instant" });
  }
}

interface ListPosition {
  sort?: string;
  descending: boolean;
  top: number;
}

function sortableResults(
  root: HTMLElement,
  results: HTMLElement,
  signal: AbortSignal
) {
  const list = find(results, "[data-catalog-rows]");
  const actions = locationActions(results, signal);
  const buttons = results.querySelectorAll<HTMLButtonElement>("[data-sort]");
  const collator = new Intl.Collator("en", {
    numeric: true,
    sensitivity: "base",
  });
  let rows: Rows = [];
  const previous: ListPosition | undefined = history.state?.catalogList;
  let active = [...buttons].find(
    (button) => button.dataset.sort === previous?.sort
  );
  let descending = previous?.descending ?? false;
  let restorePaths: (() => void)[] = [];

  function orderedRows() {
    const field = active?.dataset.sort;
    if (!field) {
      return rows.map(({ row }) => row);
    }
    const sorted = rows.map(({ row }) => ({
      row,
      value: find(row, `.${field}`).textContent.trim(),
    }));
    sorted.sort(
      (a, b) => collator.compare(a.value, b.value) * (descending ? -1 : 1)
    );
    return sorted.map(({ row }) => row);
  }

  function render() {
    const ordered = orderedRows();
    // Cover the first screen before the observer runs, even after sorting.
    // Each row has room for a 40px action.
    if (actions && ordered.length) {
      for (const row of ordered.slice(0, Math.ceil(window.innerHeight / 40))) {
        actions.decorate(row);
      }
    }
    list.replaceChildren(...ordered);
  }

  function updateSort(feedback: boolean) {
    for (const control of buttons) {
      delete control.dataset.direction;
      control.removeAttribute("aria-description");
    }
    if (active) {
      const direction = descending ? "descending" : "ascending";
      active.dataset.direction = direction;
      active.setAttribute("aria-description", direction);
      if (feedback) {
        announce(`${active.getAttribute("aria-label")}, ${direction}`);
      }
    } else if (feedback) {
      announce("Default order restored");
    }
  }

  function sort(button: HTMLButtonElement) {
    if (button === active && descending) {
      active = undefined;
    } else {
      descending = active === button;
      active = button;
    }
    updateSort(true);
    render();
    revealStart(root);
  }

  updateSort(false);
  for (const button of buttons) {
    button.addEventListener("click", () => sort(button));
  }

  return (matches: Rows, query: string) => {
    // The same nodes can return to the directory, even after an empty result.
    for (const restore of restorePaths) {
      restore();
    }
    restorePaths = prepareLocations(matches, query, actions);
    rows = matches;
    render();
  };
}

function selectFilter(select: HTMLSelectElement, value: string | null) {
  select.value = value?.toLowerCase() ?? "";
  if (select.selectedIndex === -1) {
    select.value = "";
  }
  return select.selectedOptions[0]?.dataset.label;
}

function catalogFilter(
  root: HTMLElement,
  select: HTMLSelectElement | null,
  provider: HTMLSelectElement | null,
  signal: AbortSignal
) {
  const isArtifacts = root.dataset.catalog === ARTIFACTS_PATH;
  const groups = root.querySelector<HTMLElement>("[data-default]");
  const results = find(root, "[data-results]");
  const empty = find(root, "[data-empty]");
  const broader = empty.querySelector<HTMLAnchorElement>("[data-empty-link]");
  const status = find(results, "[data-status]");
  const heading = root
    .closest(".catalog-page")
    ?.querySelector(".catalog-heading");
  const total = heading?.querySelector(".catalog-total");
  const context = heading?.querySelector(".catalog-scope");
  const views = root.querySelectorAll<HTMLButtonElement>("[data-view]");
  const panel = root.querySelector<HTMLElement>(
    ".catalog-categories .catalog-options"
  );
  const render = sortableResults(root, results, signal);
  // The initial category grid already has its links in the right order.
  // Wait for a list or filter before walking every cell and indexing paths.
  const count = root.querySelectorAll("li[data-slug]").length;
  let sections: { section: HTMLElement; entries: Rows }[] = [];
  let rows: Rows | undefined;
  function indexRows() {
    if (!groups) {
      return readRows(results);
    }
    sections = [...groups.querySelectorAll<HTMLElement>("[data-category]")].map(
      (section) => ({ section, entries: readRows(section) })
    );
    return sections
      .flatMap(({ entries }) => entries)
      .toSorted(
        (a, b) => Number(a.row.dataset.order) - Number(b.row.dataset.order)
      );
  }
  let previousCategory = "";

  function syncCategory() {
    if (!select || !panel) {
      return;
    }
    if (previousCategory !== select.value) {
      previousCategory = select.value;
      window.dispatchEvent(new Event(CATALOG_CATEGORY_CHANGE));
    }
    const option = panel.querySelectorAll("input")[select.selectedIndex];
    if (!option.checked) {
      option.checked = true;
      const row = option.closest("label");
      panel.scrollTop =
        row && row.offsetTop + row.offsetHeight > panel.clientHeight
          ? row.offsetTop - panel.clientHeight / 2
          : 0;
    }
    // On wide screens the list replaces the focused dropdown.
    if (document.activeElement === select && option.checkVisibility()) {
      option.focus();
    }
  }

  return (value: string, params: URLSearchParams) => {
    const query = value.trim();
    const providerLabel =
      provider && selectFilter(provider, params.get(PROVIDER_QUERY_PARAM));
    const scenarioId = isArtifacts ? params.get("scenario") : null;
    const scenario =
      scenarioId && Object.hasOwn(scenarios, scenarioId)
        ? scenarios[scenarioId]
        : undefined;
    const categoryLabel = select
      ? selectFilter(
          select,
          params.get(CATEGORY_QUERY_PARAM) ||
            (isArtifacts ? params.get("filter") : null)
        )
      : root.dataset.scope;
    const category = select?.value;
    const filtering = Boolean(query || category || provider?.value || scenario);
    const list = !groups || filtering || params.get("view") === "list";
    if (groups) {
      if (!list && groups.hidden) {
        for (const { section, entries } of sections) {
          section.replaceChildren(...entries.map(({ row }) => row));
        }
      }
      groups.hidden = list;
    }
    root.toggleAttribute("data-list", list);
    syncCategory();
    root.toggleAttribute("data-filtering", filtering);
    root.toggleAttribute("data-single-category", Boolean(category));
    for (const button of views) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.view === (list ? "list" : "grid"))
      );
    }
    let matches: Rows = [];
    if (list) {
      rows ??= indexRows();
      const scopedRows = provider?.value
        ? rows.filter((entry) => entry.provider === provider.value)
        : rows;
      matches = catalogMatches(scopedRows, query, category, scenario);
    }
    results.classList.toggle("hidden", !matches.length);
    empty.classList.toggle("hidden", !list || Boolean(matches.length));
    render(matches, query);

    const scope = [providerLabel, categoryLabel].filter(Boolean).join(" ");
    const suffix =
      scope && root.dataset.catalog !== COLLECTIONS_PATH ? ` in ${scope}` : "";
    find(empty, "[data-empty-match]").hidden = !query;
    find(empty, "[data-empty-query]").textContent = query;
    find(empty, "[data-empty-category]").textContent = suffix;
    if (broader) {
      broader.href = searchListPath(ARTIFACTS_PATH, query);
    }
    for (const link of root.querySelectorAll<HTMLAnchorElement>(
      "a.catalog-option"
    )) {
      link.href = query ? searchListPath(link.pathname, query) : link.pathname;
    }
    if (total) {
      total.textContent = String(filtering ? matches.length : count);
    }
    if (context) {
      context.toggleAttribute("data-scenario", Boolean(scenario));
      context.textContent =
        scenario?.label ?? (category && !provider ? (categoryLabel ?? "") : "");
    }
    status.textContent = filtering
      ? `${matches.length} of ${count} ${root.dataset.noun}`
      : `${count} ${root.dataset.noun}`;
    find(results, "[data-result-label]").textContent = query
      ? `Results for “${query}”${suffix}`
      : scope || scenario?.label || "All results";
    return matches.length;
  };
}

async function restoreScroll(
  viewport: HTMLElement,
  top: number,
  signal: AbortSignal
) {
  viewport.scrollTop = top;
  // WebKit can clamp the position before the Astro swap and table layout
  // settle, even if the fonts are already cached.
  const restored = viewport.scrollTop;
  if (restored < top) {
    await document.fonts.ready;
    requestAnimationFrame(() => {
      if (!signal.aborted && viewport.scrollTop === restored) {
        viewport.scrollTop = top;
      }
    });
  }
}

function bindSearch(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const viewport = find(root, ".scroll-viewport");
  const input = find<HTMLInputElement>(root, 'input[type="search"]');
  const clear = find(root, "[data-clear]");
  const basePath = root.dataset.catalog ?? window.location.pathname;
  const select = root.querySelector<HTMLSelectElement>(
    "[data-category-select]"
  );
  const toolbar = find(root, "[data-catalog-toolbar]");
  const provider = root.querySelector<HTMLSelectElement>(
    "[data-provider-select]"
  );
  const apply = catalogFilter(root, select, provider, signal);
  const tracking = createSearchTracker("catalog");
  let appliedQuery = "";
  let timer: number | undefined;

  // Keyboard shortcuts can move focus to search without a click outside the menu.
  const trigger = toolbar.querySelector<HTMLButtonElement>("[popovertarget]");
  const menu = trigger?.popoverTargetElement;
  if (menu instanceof HTMLElement) {
    document.addEventListener(
      "focusin",
      ({ target }) => {
        if (
          target instanceof Node &&
          target !== trigger &&
          !menu.contains(target)
        ) {
          menu.hidePopover();
        }
      },
      { signal }
    );
  }

  function refresh() {
    window.clearTimeout(timer);
    tracking.cancel();
    const params = new URLSearchParams(window.location.search);
    const query = params.get(SEARCH_QUERY_PARAM) ?? "";
    input.value = query;
    appliedQuery = query.trim();
    apply(query, params);
  }

  // Astro restores document scroll. Save the list's own scrollport and order
  // on the entry we're leaving, never on a Back/Forward destination.
  function savePosition() {
    const active = root.querySelector<HTMLElement>("[data-direction]");
    const catalogList: ListPosition = {
      sort: active?.dataset.sort,
      descending: active?.dataset.direction === "descending",
      top: viewport.scrollTop,
    };
    history.replaceState({ ...history.state, catalogList }, "");
  }

  function submit(changeCategory = false, view?: string) {
    window.clearTimeout(timer);
    const query = input.value.trim();
    const url = new URL(basePath, window.location.origin);
    if (
      select &&
      (view ?? new URLSearchParams(window.location.search).get("view")) ===
        "list"
    ) {
      url.searchParams.set("view", "list");
    }
    if (select?.value) {
      url.searchParams.set(CATEGORY_QUERY_PARAM, select.value);
    }
    if (provider?.value) {
      url.searchParams.set(PROVIDER_QUERY_PARAM, provider.value);
    }
    if (query) {
      url.searchParams.set(SEARCH_QUERY_PARAM, query);
    }
    const state = { ...history.state, catalogList: undefined };
    if (changeCategory) {
      savePosition();
      history.pushState(state, "", url);
    } else {
      history.replaceState(state, "", url);
    }
    revealStart(root);
    const count = apply(query, url.searchParams);
    if (query !== appliedQuery) {
      tracking.schedule(query, count);
      appliedQuery = query;
    }
  }

  function reset() {
    input.value = "";
    submit();
    input.focus();
  }

  root.addEventListener(
    "change",
    ({ target }) => {
      if (!select) {
        return;
      }
      if (provider && target === provider) {
        submit(true);
        return;
      }
      const fromList =
        target instanceof HTMLInputElement && target.type === "radio";
      if (fromList) {
        select.value = target.value;
      } else if (target !== select) {
        return;
      }
      trackCategoryFilterUsed(select.value || "all", "catalog");
      submit(true, fromList && !select.value ? "list" : undefined);
    },
    { signal }
  );
  const layout = toolbar.querySelector<HTMLElement>(".catalog-view");
  if (layout) {
    // Take over from the inline handler once we can render the chosen view.
    layout.onclick = ({ target }) => {
      const button =
        target instanceof Element && target.closest<HTMLElement>("[data-view]");
      if (button) {
        submit(false, button.dataset.view);
      }
    };
  }
  toolbar.querySelector("[data-reset]")?.addEventListener(
    "click",
    () => {
      if (select) {
        select.value = "";
      }
      if (provider) {
        provider.value = "";
      }
      reset();
    },
    { signal }
  );

  root.addEventListener(
    "click",
    ({ target }) => {
      const link =
        target instanceof Element &&
        target.closest<HTMLAnchorElement>("a[data-artifact-link]");
      if (link && appliedQuery) {
        tracking.select(link.pathname);
      }
    },
    { signal }
  );
  input.addEventListener(
    "input",
    () => {
      tracking.cancel();
      window.clearTimeout(timer);
      timer = window.setTimeout(submit, 90);
    },
    { signal }
  );
  input.addEventListener(
    "keydown",
    (event) => {
      if (
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      ) {
        return;
      }
      if (event.key === "Escape" && input.value) {
        event.preventDefault();
        event.stopPropagation();
        reset();
      }
      if (event.key === "Enter" || event.key === "ArrowDown") {
        if (input.value.trim() !== appliedQuery) {
          submit();
        }
        const first = root.querySelector<HTMLAnchorElement>(
          "[data-results] [data-artifact-link], [data-default]:not([hidden]) [data-artifact-link]"
        );
        if (first && (input.value.trim() || event.key === "ArrowDown")) {
          event.preventDefault();
          if (event.key === "Enter") {
            first.click();
          } else {
            first.focus();
          }
        }
      }
    },
    { signal }
  );
  root.addEventListener(
    "keydown",
    (event) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof HTMLAnchorElement) ||
        !event.target.matches("[data-artifact-link]") ||
        (event.key !== "ArrowUp" && event.key !== "ArrowDown")
      ) {
        return;
      }
      const links = [
        ...root.querySelectorAll<HTMLAnchorElement>("[data-artifact-link]"),
      ].filter((link) => link.checkVisibility());
      const index = links.indexOf(event.target);
      const next =
        event.key === "ArrowUp"
          ? (links[index - 1] ?? input)
          : links[index + 1];
      if (next) {
        event.preventDefault();
        next.focus();
      }
    },
    { signal }
  );
  clear.addEventListener("click", reset, { signal });
  window.addEventListener("popstate", refresh, { signal });
  document.querySelector('.workspace-footer a[href="#top"]')?.addEventListener(
    "click",
    () => {
      viewport.scrollTop = 0;
    },
    { signal }
  );
  // The new page can accept input before astro:page-load. Preserve an early
  // edit without replacing filters already present in the incoming URL.
  const initialUrl = new URL(window.location.href);
  for (const [control, key] of [
    [input, SEARCH_QUERY_PARAM],
    [provider, PROVIDER_QUERY_PARAM],
    [select, CATEGORY_QUERY_PARAM],
  ] as const) {
    if (
      control?.value &&
      (control === document.activeElement || !initialUrl.searchParams.has(key))
    ) {
      initialUrl.searchParams.set(key, control.value);
    }
  }
  if (initialUrl.href !== window.location.href) {
    history.replaceState(history.state, "", initialUrl);
  }
  refresh();
  // Measure only after the filtered table has replaced the category grid.
  const disconnect = observeTableFrame(find(root, ".scroll-frame"));
  document.addEventListener(
    "astro:before-swap",
    (event) => {
      if (event.navigationType === "push") {
        savePosition();
      }
      window.clearTimeout(timer);
      tracking.cancel();
      disconnect?.();
      controller.abort();
    },
    { once: true }
  );
  const position: ListPosition | undefined = history.state?.catalogList;
  if (position?.top) {
    restoreScroll(viewport, position.top, signal);
  }
}

// A fast Back navigation can finish two page loads on the same DOM.
// Bind once, before the first render moves rows out of their category cards.
const catalogs = new WeakSet<HTMLElement>();
document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>("[data-catalog]");
  if (root && !catalogs.has(root)) {
    catalogs.add(root);
    bindSearch(root);
  }
});
