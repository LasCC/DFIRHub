import {
  createSearchTracker,
  trackCategoryFilterUsed,
} from "../../lib/analytics";
import {
  ARTIFACTS_PATH,
  CATEGORY_QUERY_PARAM,
  SEARCH_QUERY_PARAM,
  searchListPath,
} from "../../lib/routes";
import { scenarios } from "./scenarios";

const EVENT_ID = /^\d+$/u;
const WHITESPACE = /\s+/u;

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

function catalogFilter(root: HTMLElement, select: HTMLSelectElement) {
  const isArtifacts = root.dataset.catalog === ARTIFACTS_PATH;
  const groups = find(root, "[data-default]");
  const results = find(root, "[data-results]");
  const empty = find(root, "[data-empty]");
  const list = find(results, "ul");
  const status = find(results, "[data-status]");
  // Restore source order for search, independently of the card highlights.
  const rows = [...groups.querySelectorAll<HTMLLIElement>("li[data-search]")];
  rows.sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
  groups.dataset.catalogReady = "";

  return (value: string, params: URLSearchParams) => {
    const query = value.trim();
    const needle = query.toLowerCase();
    const numeric = EVENT_ID.test(needle);
    select.value = (
      params.get(CATEGORY_QUERY_PARAM) ||
      (isArtifacts && params.get("filter")) ||
      ""
    ).toLowerCase();
    if (select.selectedIndex === -1) {
      select.value = "";
    }
    const category = select.value;
    const categoryLabel = select.selectedOptions[0]?.dataset.label;
    const scenarioId = isArtifacts ? params.get("scenario") : null;
    const scenario =
      scenarioId && Object.hasOwn(scenarios, scenarioId)
        ? scenarios[scenarioId]
        : undefined;
    const filtering = Boolean(query || category || scenario);
    const matches = filtering
      ? rows.filter(({ dataset, parentElement }) => {
          if (category && parentElement?.dataset.category !== category) {
            return false;
          }
          if (numeric && dataset.eventId !== undefined) {
            return dataset.eventId.startsWith(needle);
          }
          if (needle) {
            return dataset.search?.includes(needle);
          }
          return !scenario || scenario.slugs.includes(dataset.slug ?? "");
        })
      : [];

    const suffix = categoryLabel ? ` in ${categoryLabel}` : "";
    groups.classList.toggle("hidden", filtering);
    results.classList.toggle("hidden", matches.length === 0);
    empty.classList.toggle("hidden", !filtering || matches.length > 0);
    find(empty, "[data-empty-query]").textContent = query;
    find(empty, "[data-empty-category]").textContent = suffix;
    list.replaceChildren(...matches.map((row) => row.cloneNode(true)));
    status.textContent = `${matches.length} of ${rows.length} ${root.dataset.noun}`;
    find(results, "[data-result-label]").textContent = query
      ? `Results for "${query}"${suffix}`
      : (categoryLabel ?? scenario?.label ?? "Results");
    return matches.length;
  };
}

function listFilter(root: HTMLElement) {
  const rows = root.querySelectorAll<HTMLLIElement>("li[data-search]");
  const status = find(root, "[data-status]");
  const initialStatus = status.textContent;
  const results = find(root, "[data-results]");
  const label = find(results, "[data-result-label]");
  const initialLabel = label.textContent;
  const noun = root.dataset.listSearch;
  const total = `${rows.length} ${noun}${rows.length === 1 ? "" : "s"}`;
  const more = root.querySelector<HTMLDetailsElement>("details[data-more]");
  const toggle = more && find(more, "summary");
  let expanded = more?.open;

  return (value: string) => {
    const query = value.trim();
    const terms = query.toLowerCase().split(WHITESPACE).filter(Boolean);
    // Search the full list and restore the disclosure when the query clears.
    if (more && toggle && toggle.hidden !== Boolean(query)) {
      if (query) {
        expanded = more.open;
      }
      more.open = Boolean(query || expanded);
      toggle.hidden = Boolean(query);
    }

    let visible = 0;
    for (const row of rows) {
      row.hidden = !terms.every((term) => row.dataset.search?.includes(term));
      if (!row.hidden) {
        visible++;
      }
    }
    find(root, "[data-empty]").classList.toggle("hidden", visible > 0);
    find(root, "[data-empty-query]").textContent = query;
    find<HTMLAnchorElement>(root, "[data-empty-link]").href = searchListPath(
      ARTIFACTS_PATH,
      query
    );
    status.textContent = query ? `${visible} of ${total}` : initialStatus;
    results.hidden = visible === 0;
    label.textContent = query ? `Results for "${query}"` : initialLabel;
    return visible;
  };
}

function bindSearch(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const input = find<HTMLInputElement>(root, 'input[type="search"]');
  const clear = find(root, "[data-clear]");
  const basePath = root.dataset.catalog;
  const select = basePath
    ? find<HTMLSelectElement>(root, "[data-category-select]")
    : null;
  const toolbar = root.querySelector<HTMLElement>("[data-catalog-toolbar]");
  const apply = select ? catalogFilter(root, select) : listFilter(root);
  const tracking = createSearchTracker("catalog");
  let appliedQuery = "";
  let timer: number | undefined;

  // Keyboard shortcuts can move focus to search without a click outside the menu.
  const trigger = toolbar?.querySelector<HTMLButtonElement>("[popovertarget]");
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
    clear.classList.toggle("hidden", !input.value.trim());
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

  function submit(changeCategory = false) {
    window.clearTimeout(timer);
    const query = input.value.trim();
    const url = new URL(
      basePath ?? window.location.href,
      window.location.origin
    );
    if (select?.value) {
      url.searchParams.set(CATEGORY_QUERY_PARAM, select.value);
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
    // Keep the first match visible when filtering from the sticky toolbar.
    if (toolbar && toolbar.offsetTop > 0) {
      root.scrollIntoView({ behavior: "instant" });
    }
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
  }

  select?.addEventListener(
    "change",
    () => {
      trackCategoryFilterUsed(select.value || "all", "catalog");
      submit(true);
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
      timer = window.setTimeout(submit, basePath ? 150 : 100);
    },
    { signal }
  );
  input.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && !basePath && input.value) {
        event.preventDefault();
        reset();
      }
      if (event.key === "Enter") {
        submit();
        tracking.flush();
        if (!basePath) {
          const first = root.querySelector<HTMLAnchorElement>(
            "li[data-search]:not([hidden]) a"
          );
          if (first) {
            event.preventDefault();
            first.click();
          }
        }
      }
    },
    { signal }
  );
  clear.addEventListener(
    "click",
    () => {
      reset();
      input.focus();
    },
    { signal }
  );
  window.addEventListener("popstate", refresh, { signal });
  document.addEventListener(
    "astro:before-swap",
    () => {
      window.clearTimeout(timer);
      tracking.cancel();
      controller.abort();
    },
    { once: true }
  );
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
