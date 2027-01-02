import { matchesWindowsPath } from "@/lib/windowsPath";

import "../copy/copy";
import { bindEvidenceSelection } from "../reference/evidenceSelection";

function pathRow(button: HTMLButtonElement) {
  const name = button.querySelector<HTMLElement>(".path-name");
  const label = name?.textContent.toLowerCase();
  const comment = button.querySelector("p")?.textContent.toLowerCase();
  const path = button.querySelector("code")?.textContent ?? "";
  button.dataset.copy = path;
  const type = button.dataset.type ?? "";

  return {
    value: path,
    match(term: string, types: Set<string>) {
      const match =
        !term ||
        matchesWindowsPath(path, term) ||
        Boolean(comment?.includes(term));
      const visible =
        (!types.size || types.has(type)) &&
        (match || Boolean(label?.includes(term)));
      if (button.hidden === visible) {
        button.hidden = !visible;
      }
      // Surface a name normally omitted beside a comment if it alone matched.
      if (name && comment) {
        name.hidden = match;
      }
      return visible;
    },
  };
}

function pathGroup(group: HTMLElement, artifact: string) {
  const name = (group.dataset.group ?? artifact).toLowerCase();
  const details = group.querySelector("details");
  const count = details?.querySelector("summary span");
  const rows = [
    ...group.querySelectorAll<HTMLButtonElement>(".path-entry"),
  ].map(pathRow);
  let beforeFilter: boolean | undefined;
  return {
    size: rows.length,
    matchPaths(term: string, types: Set<string>) {
      const query = name.includes(term) ? "" : term;
      const matches = rows.filter((row) => row.match(query, types));
      if (details && count) {
        group.hidden = !matches.length;
        count.textContent = `${matches.length} ${matches.length === 1 ? "path" : "paths"}`;
      }
      return matches;
    },
    reveal(enabled: boolean) {
      if (!details) {
        return;
      }
      if (enabled) {
        beforeFilter ??= details.open;
        details.open = !group.hidden;
      } else if (beforeFilter !== undefined) {
        details.open = beforeFilter;
        beforeFilter = undefined;
      }
    },
  };
}

function bindPathFilters(browser: HTMLElement, artifact: string) {
  const input = browser.querySelector<HTMLInputElement>('input[type="search"]');
  const empty = browser.querySelector<HTMLElement>("[data-no-paths]");
  const list = browser.querySelector<HTMLElement>(".scroll-viewport");
  if (!(input && empty && list)) {
    return;
  }

  const sections = [...list.querySelectorAll<HTMLElement>(".path-group")];
  const groups = (sections.length ? sections : [list]).map((group) =>
    pathGroup(group, artifact)
  );
  const total = groups.reduce((sum, group) => sum + group.size, 0);
  const updateSelection = bindEvidenceSelection(browser, "paths", total);
  if (!updateSelection) {
    return;
  }
  const types = [
    ...browser.querySelectorAll<HTMLInputElement>("#path-types input"),
  ];
  const typeCount = browser.querySelector(".type-count");

  const update = () => {
    const term = input.value.toLowerCase().trim();
    const selected = new Set(
      types.filter((type) => type.checked).map((type) => type.value)
    );
    const active = Boolean(term || selected.size);
    const matches = groups.flatMap((group) => group.matchPaths(term, selected));
    for (const group of groups) {
      // Keep broad searches over large collections scannable.
      group.reveal(active && matches.length <= 80);
    }
    updateSelection({ matches, active });
    if (typeCount) {
      typeCount.textContent = selected.size ? String(selected.size) : "";
    }
    empty.hidden = !!matches.length;
    list.scrollTop = 0;
  };

  const readLocation = (event?: PopStateEvent) => {
    const term = new URLSearchParams(location.search).get("path") ?? "";
    if (term) {
      browser.classList.remove("short-list");
    }
    if (event || !input.value) {
      input.value = term;
    }
    update();
  };
  const filter = () => {
    update();
    // Update an incoming path link, keeping unrelated local filters private.
    const url = new URL(location.href);
    if (!url.searchParams.has("path")) {
      return;
    }
    if (input.value) {
      url.searchParams.set("path", input.value);
    } else {
      url.searchParams.delete("path");
    }
    history.replaceState(history.state, "", url);
  };
  input.addEventListener("input", filter);
  browser.querySelector("#path-types")?.addEventListener("change", update);
  browser.querySelector(".clear-paths")?.addEventListener("click", () => {
    input.value = "";
    for (const type of types) {
      type.checked = false;
    }
    filter();
    input.focus();
  });
  readLocation();
  window.addEventListener("popstate", readLocation);
  document.addEventListener(
    "astro:before-swap",
    () => window.removeEventListener("popstate", readLocation),
    { once: true }
  );
}

const initialized = new WeakSet<HTMLElement>();
document.addEventListener("astro:page-load", () => {
  const browser = document.querySelector<HTMLElement>(".path-browser");
  const artifact = browser?.closest<HTMLElement>("[data-copy-artifact]")
    ?.dataset.copyArtifact;
  if (browser && artifact && !initialized.has(browser)) {
    initialized.add(browser);
    bindPathFilters(browser, artifact);
  }
});
