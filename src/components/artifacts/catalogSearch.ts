import { trackCategoryFilterUsed } from "../../lib/analytics";
import {
  ARTIFACTS_PATH,
  artifactPath,
  CATEGORY_QUERY_PARAM,
  SEARCH_QUERY_PARAM,
  searchListPath,
} from "../../lib/routes";
import { scenarios } from "./scenarios";
import type { TargetRowData } from "./targetRow";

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

function renderTarget(template: HTMLTemplateElement, target: TargetRowData) {
  const row = document.importNode(template.content, true);
  find<HTMLAnchorElement>(row, "a").href = artifactPath(target.slug);
  find(row, "[data-category]").textContent = target.category;
  find(row, "[data-name]").textContent = target.name;
  if (target.description) {
    find(row, "[data-description]").textContent = target.description;
  }
  find(row, "[data-count]").textContent = target.count;
  return row;
}

function targetSearch(root: HTMLElement) {
  const template = find<HTMLTemplateElement>(root, "#artifact-row");
  const targets: TargetRowData[] = JSON.parse(
    find(root, "#artifacts-data").textContent
  );
  return (query: string, category: string, scenarioId: string) => {
    const scenario = Object.hasOwn(scenarios, scenarioId)
      ? scenarios[scenarioId]
      : undefined;
    if (!(query || category || scenario)) {
      return;
    }
    const needle = query.toLowerCase();
    const matches = targets.filter((target) => {
      if (category && target.category.toLowerCase() !== category) {
        return false;
      }
      if (query) {
        return [
          target.name,
          target.slug,
          target.category,
          target.description,
        ].some((field) => field.toLowerCase().includes(needle));
      }
      return !scenario || scenario.slugs.includes(target.slug);
    });
    return {
      label: scenario?.label,
      rows: matches.map((target) => renderTarget(template, target)),
      total: targets.length,
    };
  };
}

function groupedSearch(root: HTMLElement) {
  const rows = [...root.querySelectorAll<HTMLLIElement>("li[data-search]")];
  if (rows[0]?.dataset.order !== undefined) {
    rows.sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order));
  }
  return (query: string, category: string) => {
    if (!(query || category)) {
      return;
    }
    const needle = query.toLowerCase();
    const numeric = EVENT_ID.test(needle);
    const matches = rows.filter(({ dataset, parentElement }) => {
      if (!query) {
        return parentElement?.dataset.category === category;
      }
      if (numeric && dataset.eventId !== undefined) {
        return dataset.eventId.startsWith(needle);
      }
      return dataset.search?.includes(needle);
    });
    return {
      label: matches[0]?.parentElement?.dataset.label,
      rows: matches.map((row) => row.cloneNode(true)),
      total: rows.length,
    };
  };
}

function catalogFilter(
  root: HTMLElement,
  signal: AbortSignal,
  select: HTMLSelectElement | null
) {
  const isArtifacts = root.dataset.catalog === ARTIFACTS_PATH;
  const search = isArtifacts ? targetSearch(root) : groupedSearch(root);
  const groups = find(root, "[data-default]");
  const results = find(root, "[data-results]");
  const empty = find(root, "[data-empty]");
  const list = find(results, "ul");
  const status = find(results, "[data-status]");
  const buttons = root.querySelectorAll<HTMLAnchorElement>("[data-filter-id]");
  for (const button of buttons) {
    button.addEventListener(
      "click",
      () => trackCategoryFilterUsed(button.dataset.filterId ?? ""),
      { signal }
    );
  }

  return (value: string, params: URLSearchParams) => {
    const query = value.trim();
    let category = (
      params.get(CATEGORY_QUERY_PARAM) ||
      (isArtifacts && params.get("filter")) ||
      ""
    ).toLowerCase();
    if (select) {
      select.value = category;
      if (select.selectedIndex === -1) {
        select.value = "";
        category = "";
      }
    }
    for (const button of buttons) {
      if (button.dataset.filterId === (category || "all")) {
        button.dataset.active = "true";
        button.scrollIntoView({ block: "nearest", inline: "center" });
      } else {
        delete button.dataset.active;
      }
    }
    const categoryLabel = select?.selectedOptions[0]?.dataset.label;
    const suffix = categoryLabel ? ` in ${categoryLabel}` : "";
    const result = search(query, category, params.get("scenario") ?? "");
    const count = result?.rows.length;
    groups.classList.toggle("hidden", Boolean(result));
    results.classList.toggle("hidden", !count);
    empty.classList.toggle("hidden", count !== 0);
    find(empty, "[data-empty-query]").textContent = query;
    if (select) {
      find(empty, "[data-empty-category]").textContent = suffix;
    }
    list.replaceChildren(...(result?.rows ?? []));
    status.textContent =
      result && (count || !isArtifacts)
        ? `${count} of ${result.total} ${root.dataset.noun}`
        : "";
    find(results, "[data-result-label]").textContent = query
      ? `Results for "${query}"${suffix}`
      : (categoryLabel ?? result?.label ?? "Results");
  };
}

function categoryFilter(root: HTMLElement) {
  const rows = root.querySelectorAll<HTMLLIElement>("li[data-search]");
  const total = `${rows.length} ${rows.length === 1 ? "target" : "targets"}`;
  return (value: string) => {
    const query = value.trim();
    const terms = query.toLowerCase().split(WHITESPACE).filter(Boolean);
    let visible = 0;
    for (const row of rows) {
      row.hidden = !terms.every((term) => row.dataset.search?.includes(term));
      if (!row.hidden) {
        visible++;
      }
    }
    find(root, "#category-empty").classList.toggle("hidden", visible > 0);
    find(root, "#category-empty-query").textContent = query;
    find<HTMLAnchorElement>(root, "#category-empty-link").href = searchListPath(
      ARTIFACTS_PATH,
      query
    );
    find(root, "#category-count").textContent = query
      ? `${visible} of ${total}`
      : total;
  };
}

function bindSearch(root: HTMLElement) {
  const controller = new AbortController();
  const { signal } = controller;
  const input = find<HTMLInputElement>(root, 'input[type="search"]');
  const clear = find(root, "[data-clear]");
  const basePath = root.dataset.catalog;
  const select = root.querySelector<HTMLSelectElement>(
    "[data-category-select]"
  );
  const toolbar = select && find(root, "[data-catalog-toolbar]");
  const apply = basePath
    ? catalogFilter(root, signal, select)
    : categoryFilter(root);
  let timer: number | undefined;

  function syncClear() {
    clear.classList.toggle("hidden", !input.value.trim());
  }

  function refresh() {
    window.clearTimeout(timer);
    const params = new URLSearchParams(window.location.search);
    const query = params.get(SEARCH_QUERY_PARAM) ?? "";
    input.value = query;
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
    apply(query, url.searchParams);
  }

  function reset() {
    input.value = "";
    syncClear();
    submit();
  }

  select?.addEventListener(
    "change",
    () => {
      trackCategoryFilterUsed(select.value || "all");
      submit(true);
    },
    { signal }
  );

  input.addEventListener(
    "input",
    () => {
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
      controller.abort();
    },
    { once: true }
  );
  refresh();
}

document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>(
    "[data-catalog], [data-category-search]"
  );
  if (root) {
    bindSearch(root);
  }
});
