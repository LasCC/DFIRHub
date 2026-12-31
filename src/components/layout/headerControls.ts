import { CATALOG_CATEGORY_CHANGE } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";
import {
  ARTIFACTS_PATH,
  categoryPath,
  DASHBOARD_PATH,
  filteredListPath,
} from "@/lib/routes";
import { THEME_CHANGE_EVENT } from "@/lib/site";

import { readLibraryState, subscribeLibrary } from "../reference/library";
import { installLightDismissFallback } from "../ui/dialog";
import { bindQuickFind } from "./quickFindDialog";

function recentLink({ url, title, kind }: SearchSummary) {
  const link = document.createElement("a");
  link.href = url;
  link.title = title;
  const icon = document.createElement("img");
  icon.alt = "";
  icon.loading = "lazy";
  icon.width = 16;
  icon.height = 16;
  // The full icon index includes version hashes for hundreds of applications.
  // A new visitor has no recent links and doesn't need it at all.
  import("@/lib/applicationIcons")
    .then(({ referenceImage }) =>
      icon.setAttribute("src", referenceImage(url, RESULT_KINDS[kind].nav))
    )
    .catch(() => icon.remove());
  const label = document.createElement("span");
  label.textContent = title;
  link.append(icon, label);
  return link;
}

function updateLibrary(path: string) {
  const { bookmarks, recent, view } = readLibraryState();
  const personal =
    path === DASHBOARD_PATH && (view === "recent" || view === "saved");
  if (path === DASHBOARD_PATH) {
    for (const link of document.querySelectorAll<HTMLAnchorElement>(
      "[data-view-link]"
    )) {
      link.ariaCurrent =
        link.dataset.viewLink === (personal ? view : "dashboard")
          ? "page"
          : null;
    }
  }
  for (const count of document.querySelectorAll(".rail-count")) {
    count.textContent = bookmarks.length ? String(bookmarks.length) : "";
  }
  const previous = personal
    ? []
    : recent.filter(({ url }) => url !== path).slice(0, 3);
  for (const list of document.querySelectorAll<HTMLElement>(".rail-recent")) {
    list.hidden = !previous.length;
    for (const link of list.querySelectorAll("a")) {
      link.remove();
    }
    list.append(...previous.map(recentLink));
  }
}

// Catalog filters change without a page swap. Only uncommon categories need
// an extra link beyond the shortcuts already in the HTML.
function updateCategory(path: string, select: HTMLSelectElement) {
  const { label, count, image } = select.selectedOptions[0]?.dataset ?? {};
  const href =
    path === ARTIFACTS_PATH
      ? categoryPath(select.value)
      : filteredListPath(path, select.value);
  for (const parent of document.querySelectorAll<HTMLAnchorElement>(
    ".nav-entry[data-active] a"
  )) {
    const section = parent.closest<HTMLElement>(".nav-section");
    const links = section?.querySelector(".nav-children");
    if (!section || !links) {
      continue;
    }
    parent.ariaCurrent = label ? "location" : "page";
    links.querySelector("[data-extra]")?.remove();
    links.querySelector("[aria-current]")?.removeAttribute("aria-current");
    if (!label) {
      continue;
    }
    const match = links.querySelector<HTMLAnchorElement>(
      `a[href="${CSS.escape(href)}"]`
    );
    if (match) {
      match.ariaCurrent = "page";
      continue;
    }
    const extra = links.querySelector("a")?.cloneNode(true);
    if (!(extra instanceof HTMLAnchorElement)) {
      continue;
    }
    extra.dataset.extra = "";
    extra.ariaCurrent = "page";
    extra.href = href;
    extra.title = label;
    const icon = extra.querySelector("img");
    const src = image ?? parent.querySelector("img")?.src;
    if (icon && src) {
      icon.src = src;
    }
    extra.querySelector(".nav-child-name")?.replaceChildren(label);
    extra.querySelector(".nav-total")?.replaceChildren(count ?? "");
    links.append(extra);
  }
}

function syncTheme() {
  const theme = window.__dfirTheme?.get() ?? "dark";
  for (const radio of document.querySelectorAll<HTMLInputElement>(
    ".theme-option input"
  )) {
    radio.checked = radio.value === theme;
  }
}

function syncRail() {
  const control = document.querySelector<HTMLButtonElement>(".resize-rail");
  if (control) {
    const compact = document.documentElement.hasAttribute("data-rail");
    control.title = compact ? "Expand sidebar" : "Collapse sidebar";
    control.ariaLabel = control.title;
    control.ariaExpanded = String(!compact);
  }
}

function toggleRail() {
  const compact = document.documentElement.toggleAttribute("data-rail");
  try {
    localStorage.setItem("dfirhub-rail", compact ? "compact" : "expanded");
  } catch {
    // The control still works without persistent storage.
  }
}

export function installHeader() {
  // The converter also changes the rail at its compact breakpoint.
  new MutationObserver(syncRail).observe(document.documentElement, {
    attributeFilter: ["data-rail"],
  });
  const wide = matchMedia("(min-width: 1000px)");
  wide.addEventListener("change", () => {
    if (wide.matches) {
      document.querySelector<HTMLDialogElement>(".nav-drawer[open]")?.close();
    }
  });
  document.addEventListener("change", ({ target }) => {
    if (
      target instanceof HTMLInputElement &&
      target.matches(".theme-option input")
    ) {
      const { value } = target;
      if (value === "auto" || value === "dark" || value === "light") {
        window.__dfirTheme?.set(value);
      }
    }
  });
  window.addEventListener(THEME_CHANGE_EVENT, syncTheme);
  document.addEventListener(
    "toggle",
    ({ target }) => {
      if (target instanceof HTMLDetailsElement && target.open) {
        target.closest(".nav-section")?.scrollIntoView({ block: "nearest" });
      }
    },
    true
  );
  const initialized = new WeakSet<HTMLElement>();
  document.addEventListener("astro:page-load", () => {
    const header = document.querySelector<HTMLElement>("header[data-path]");
    const path = header?.dataset.path;
    if (!header || !path || initialized.has(header)) {
      return;
    }
    initialized.add(header);
    syncTheme();
    syncRail();
    document
      .querySelector(".resize-rail")
      ?.addEventListener("click", toggleRail);
    const drawer = document.querySelector<HTMLDialogElement>(".nav-drawer");
    drawer?.addEventListener("click", ({ target }) => {
      if (target instanceof Element && target.closest("a")) {
        drawer.close();
      }
    });
    for (const dialog of document.querySelectorAll<HTMLDialogElement>(
      ".nav-drawer, #keyboard-shortcuts, #quick-find"
    )) {
      installLightDismissFallback(dialog);
      if (
        dialog.id !== "quick-find" &&
        !("commandForElement" in HTMLButtonElement.prototype)
      ) {
        document
          .querySelector(`[commandfor="${dialog.id}"]`)
          ?.addEventListener("click", () => dialog.showModal());
      }
    }
    const select = document.querySelector<HTMLSelectElement>(
      "[data-category-select]"
    );
    const filter = () => select && updateCategory(path, select);
    filter();
    window.addEventListener(CATALOG_CATEGORY_CHANGE, filter);
    document
      .querySelector(".workspace-rail .nav-section:has(details[open])")
      ?.scrollIntoView({ block: "nearest" });
    const update = () => updateLibrary(path);
    update();
    const unsubscribe = subscribeLibrary(update);
    const dispose = bindQuickFind(path);
    document.addEventListener(
      "astro:before-swap",
      () => {
        window.removeEventListener(CATALOG_CATEGORY_CHANGE, filter);
        unsubscribe();
        dispose?.();
      },
      { once: true }
    );
  });
}
