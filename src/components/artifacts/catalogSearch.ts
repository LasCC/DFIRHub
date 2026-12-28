import {
  createSearchTracker,
  trackCategoryFilterUsed,
} from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { CATALOG_CATEGORY_CHANGE } from "../../lib/navigation";
import {
  ARTIFACTS_PATH,
  CATEGORY_QUERY_PARAM,
  PROVIDER_QUERY_PARAM,
  SEARCH_QUERY_PARAM,
  searchListPath,
} from "../../lib/routes";
import {
  locationLink,
  matchLocation,
  shortenWindowsPath,
} from "../../lib/windowsPath";
import { observeScrollFrame } from "../ui/scrollFrame";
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
function showLocation(cell: HTMLElement, path: string) {
  const location = shortenWindowsPath(path);
  const split = Math.max(0, location.lastIndexOf("\\"));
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
  const toggle = container
    .closest(".catalog-browser")
    ?.querySelector<HTMLTemplateElement>("[data-path-toggle]")
    ?.content.querySelector("button");
  return [...container.querySelectorAll<HTMLLIElement>("li[data-search]")].map(
    (row) => {
      const name = find(row, ".entry-name").textContent.trim();
      const paths: string[] = [];
      if (toggle && row.dataset.paths !== undefined) {
        const link = find(row, "[data-full-path]");
        const path = link.dataset.fullPath ?? "";
        paths.push(path);
        if (row.dataset.paths) {
          paths.push(...row.dataset.paths.split("\n"));
        }
        showLocation(find(link, ".font-mono"), path);
        const button = toggle.cloneNode(true) as HTMLButtonElement;
        button.setAttribute("aria-label", `Preview full path for ${name}`);
        row.append(button);
      }
      return {
        row,
        location: paths[0],
        category: row.parentElement?.dataset.category,
        provider: row.dataset.provider,
        eventId: row.dataset.eventId,
        name: name.toLowerCase(),
        search: [row.dataset.search, ...paths, ...paths.map(shortenWindowsPath)]
          .join(" ")
          .toLowerCase(),
        slug: row.dataset.slug,
      };
    }
  );
}

type Rows = ReturnType<typeof readRows>;

function showMatchingPaths(matches: Rows, query: string) {
  const restore: (() => void)[] = [];
  for (const { row, name, location } of matches) {
    if (!location || !row.dataset.paths) {
      continue;
    }
    const match = matchLocation(name, query, location, row.dataset.paths);
    if (!match?.pathFilter) {
      continue;
    }
    const link = find<HTMLAnchorElement>(row, "[data-full-path]");
    const cell = find(link, ".font-mono");
    const href = link.pathname;
    link.href = locationLink(href, match.pathFilter);
    link.dataset.fullPath = match.location;
    showLocation(cell, match.location);
    restore.push(() => {
      link.href = href;
      link.dataset.fullPath = location;
      showLocation(cell, location);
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

function sortableResults(root: HTMLElement, results: HTMLElement) {
  const list = find(results, "[data-catalog-rows]");
  const buttons = results.querySelectorAll<HTMLButtonElement>("[data-sort]");
  const collator = new Intl.Collator("en", {
    numeric: true,
    sensitivity: "base",
  });
  let rows: Rows = [];
  let active: HTMLButtonElement | undefined;
  let descending = false;
  let restorePaths: (() => void)[] = [];

  function render() {
    const field = active?.dataset.sort;
    if (!field) {
      list.replaceChildren(...rows.map(({ row }) => row));
      return;
    }
    const sorted = rows.map(({ row }) => ({
      row,
      value: find(row, `.${field}`).textContent.trim(),
    }));
    sorted.sort(
      (a, b) => collator.compare(a.value, b.value) * (descending ? -1 : 1)
    );
    list.replaceChildren(...sorted.map(({ row }) => row));
  }

  function sort(button: HTMLButtonElement) {
    if (button === active && descending) {
      active = undefined;
    } else {
      descending = active === button;
      active = button;
    }
    for (const control of buttons) {
      delete control.dataset.direction;
      control.removeAttribute("aria-description");
    }
    if (active) {
      const direction = descending ? "descending" : "ascending";
      active.dataset.direction = direction;
      active.setAttribute("aria-description", direction);
      announce(`${button.getAttribute("aria-label")}, ${direction}`);
    } else {
      announce("Default order restored");
    }
    render();
    revealStart(root);
  }

  for (const button of buttons) {
    button.addEventListener("click", () => sort(button));
  }

  return (matches: Rows, query: string) => {
    // The same nodes can return to the directory, even after an empty result.
    for (const restore of restorePaths) {
      restore();
    }
    restorePaths = query ? showMatchingPaths(matches, query) : [];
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
  select: HTMLSelectElement,
  provider: HTMLSelectElement | null
) {
  const isArtifacts = root.dataset.catalog === ARTIFACTS_PATH;
  const groups = find(root, "[data-default]");
  const results = find(root, "[data-results]");
  const empty = find(root, "[data-empty]");
  const status = find(results, "[data-status]");
  const views = root.querySelectorAll<HTMLButtonElement>("[data-view]");
  const panel = find(root, ".catalog-options");
  const categories = panel.querySelectorAll("input");
  const render = sortableResults(root, results);
  // Move the existing links between their category and the unified table.
  // Search uses source order, independent of the featured items in each card.
  const sections = [
    ...groups.querySelectorAll<HTMLElement>("[data-category]"),
  ].map((section) => ({
    section,
    entries: readRows(section),
  }));
  const rows = sections.flatMap(({ entries }) => entries);
  let previousCategory = "";
  rows.sort(
    (a, b) => Number(a.row.dataset.order) - Number(b.row.dataset.order)
  );

  return (value: string, params: URLSearchParams) => {
    const query = value.trim();
    const categoryLabel = selectFilter(
      select,
      params.get(CATEGORY_QUERY_PARAM) ||
        (isArtifacts ? params.get("filter") : null)
    );
    const providerLabel =
      provider && selectFilter(provider, params.get(PROVIDER_QUERY_PARAM));
    const scope = [providerLabel, categoryLabel].filter(Boolean).join(" ");
    const category = select.value;
    // Catalog controls update history in place, without a page navigation.
    if (previousCategory !== category) {
      previousCategory = category;
      window.dispatchEvent(new Event(CATALOG_CATEGORY_CHANGE));
    }
    const pickerFocused = document.activeElement === select;
    const scenarioId = isArtifacts ? params.get("scenario") : null;
    const scenario =
      scenarioId && Object.hasOwn(scenarios, scenarioId)
        ? scenarios[scenarioId]
        : undefined;
    const filtering = Boolean(query || category || provider?.value || scenario);
    const list = filtering || params.get("view") === "list";
    root.toggleAttribute("data-filtering", filtering);
    for (const button of views) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.view === (list ? "list" : "grid"))
      );
    }
    if (!list && groups.hidden) {
      for (const { section, entries } of sections) {
        section.replaceChildren(...entries.map(({ row }) => row));
      }
    }
    groups.hidden = list;
    // Both controls are rendered from the same ordered set of categories.
    const option = categories[select.selectedIndex];
    if (!option.checked) {
      option.checked = true;
      const row = option.closest("label");
      panel.scrollTop =
        row && row.offsetTop + row.offsetHeight > panel.clientHeight
          ? row.offsetTop - panel.clientHeight / 2
          : 0;
    }
    // On wide screens the list replaces the focused dropdown.
    if (pickerFocused && option.checkVisibility()) {
      option.focus();
    }
    const scopedRows = provider?.value
      ? rows.filter((entry) => entry.provider === provider.value)
      : rows;
    const matches = list
      ? catalogMatches(scopedRows, query, category, scenario)
      : [];
    results.classList.toggle("hidden", !matches.length);
    empty.classList.toggle("hidden", !list || Boolean(matches.length));
    render(matches, query);

    const suffix = scope ? ` in ${scope}` : "";
    find(empty, "[data-empty-match]").hidden = !query;
    find(empty, "[data-empty-query]").textContent = query;
    find(empty, "[data-empty-category]").textContent = suffix;
    status.textContent = filtering
      ? `${matches.length} of ${rows.length} ${root.dataset.noun}`
      : `${rows.length} ${root.dataset.noun}`;
    find(results, "[data-result-label]").textContent = query
      ? `Results for “${query}”${suffix}`
      : scope || scenario?.label || "All results";
    return matches.length;
  };
}

function listFilter(root: HTMLElement) {
  const rows = readRows(root);
  const results = find(root, "[data-results]");
  const render = sortableResults(root, results);
  const status = find(results, "[data-status]");
  const initialStatus = status.textContent;
  const label = find(results, "[data-result-label]");
  const initialLabel = label.textContent;

  return (value: string) => {
    const query = value.trim();
    root.toggleAttribute("data-filtering", Boolean(query));
    const matches = catalogMatches(rows, query);
    render(matches, query);
    find(root, "[data-empty]").classList.toggle(
      "hidden",
      Boolean(matches.length)
    );
    find(root, "[data-empty-query]").textContent = query;
    find<HTMLAnchorElement>(root, "[data-empty-link]").href = searchListPath(
      ARTIFACTS_PATH,
      query
    );
    status.textContent = query
      ? `${matches.length} of ${initialStatus}`
      : initialStatus;
    results.hidden = !matches.length;
    label.textContent = query ? `Results for “${query}”` : initialLabel;
    return matches.length;
  };
}

function bindSearch(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const disconnect = observeScrollFrame(find(root, ".scroll-frame"));
  const input = find<HTMLInputElement>(root, 'input[type="search"]');
  const clear = find(root, "[data-clear]");
  const basePath = root.dataset.catalog;
  const select = basePath
    ? find<HTMLSelectElement>(root, "[data-category-select]")
    : null;
  const toolbar = find(root, "[data-catalog-toolbar]");
  const provider = root.querySelector<HTMLSelectElement>(
    "[data-provider-select]"
  );
  const apply = select
    ? catalogFilter(root, select, provider)
    : listFilter(root);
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

  function syncClear() {
    clear.classList.toggle("hidden", !input.value);
  }

  function refresh() {
    window.clearTimeout(timer);
    tracking.cancel();
    const params = new URLSearchParams(window.location.search);
    const query = params.get(SEARCH_QUERY_PARAM) ?? "";
    input.value = query;
    appliedQuery = query.trim();
    syncClear();
    apply(query, params);
  }

  function submit(changeCategory = false, view?: string) {
    window.clearTimeout(timer);
    const query = input.value.trim();
    const url = new URL(
      basePath ?? window.location.href,
      window.location.origin
    );
    if (
      basePath &&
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
    } else {
      url.searchParams.delete(SEARCH_QUERY_PARAM);
    }
    if (changeCategory) {
      history.pushState(history.state, "", url);
    } else {
      history.replaceState(history.state, "", url);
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
    syncClear();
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
  for (const button of toolbar.querySelectorAll<HTMLButtonElement>(
    "[data-view]"
  )) {
    button.addEventListener(
      "click",
      () => {
        submit(false, button.dataset.view);
      },
      { signal }
    );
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
      syncClear();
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
  document.addEventListener(
    "astro:before-swap",
    () => {
      window.clearTimeout(timer);
      tracking.cancel();
      disconnect?.();
      controller.abort();
    },
    { once: true }
  );
  // The new page can accept input before astro:page-load. Preserve an early
  // edit without replacing filters already present in the incoming URL.
  for (const [control, key] of [
    [input, SEARCH_QUERY_PARAM],
    [provider, PROVIDER_QUERY_PARAM],
    [select, CATEGORY_QUERY_PARAM],
  ] as const) {
    if (control?.value && document.activeElement === control) {
      const url = new URL(window.location.href);
      url.searchParams.set(key, control.value);
      history.replaceState(history.state, "", url);
    }
  }
  refresh();
}

document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>(
    "[data-catalog], [data-list-search]"
  );
  if (root) {
    bindSearch(root);
  }
});
