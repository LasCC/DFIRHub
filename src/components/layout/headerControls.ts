import { CATALOG_CATEGORY_CHANGE } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";
import { catalogCategoryPath, DASHBOARD_PATH } from "@/lib/routes";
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
  if (path === DASHBOARD_PATH) {
    const activeView =
      view === "recent" || view === "saved" ? view : "dashboard";
    for (const link of document.querySelectorAll<HTMLAnchorElement>(
      "[data-view-link]"
    )) {
      link.ariaCurrent = link.dataset.viewLink === activeView ? "page" : null;
    }
  }
  for (const count of document.querySelectorAll(".rail-count")) {
    count.textContent = bookmarks.length ? String(bookmarks.length) : "";
  }
  const previous = recent.filter(({ url }) => url !== path).slice(0, 3);
  for (const list of document.querySelectorAll<HTMLElement>(".rail-recent")) {
    list.hidden = !previous.length;
    for (const link of list.querySelectorAll("a")) {
      link.remove();
    }
    list.append(...previous.map(recentLink));
  }
}

// Short lists fit under their heading. Long ones should reveal the active link
// or start at the heading so the first categories are immediately reachable.
function revealSection(section: Element | null, animate = false) {
  const list = section?.closest(".rail-list");
  if (!section || !list?.clientHeight) {
    return;
  }
  const active = section.querySelector("details[open] a[aria-current]");
  const long = section.clientHeight > list.clientHeight;
  const target = long && active ? active : section;
  const smooth =
    animate && matchMedia("(prefers-reduced-motion: no-preference)").matches;
  target.scrollIntoView({
    block: long && !active ? "start" : "nearest",
    behavior: smooth ? "smooth" : "instant",
  });
}

// Catalog filters change without a page swap.
function updateCategory(path: string, category: string) {
  const parent = document.querySelector<HTMLAnchorElement>(
    ".nav-entry[data-active] a"
  );
  const section = parent?.closest(".nav-section");
  if (!parent || !section) {
    return;
  }
  const href = catalogCategoryPath(path, category);
  const match = category
    ? section.querySelector<HTMLAnchorElement>(
        `.nav-children a[href="${CSS.escape(href)}"]`
      )
    : null;
  const previous = section.querySelector(".nav-children [aria-current]");
  if (previous === match) {
    return;
  }
  parent.ariaCurrent = match ? "location" : "page";
  previous?.removeAttribute("aria-current");
  if (match) {
    match.ariaCurrent = "page";
  }
  revealSection(section, true);
}

function revealActiveLibrary(container: ParentNode) {
  const section = container.querySelector(
    ".nav-section:has(.nav-entry[data-active])"
  );
  const opening = section?.querySelector(
    "details[open]:not([data-initially-open])"
  );
  revealSection(section, Boolean(opening));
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
  if (!compact) {
    revealActiveLibrary(document);
  }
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
    "astro:before-swap",
    ({ sourceElement, newDocument }) => {
      // A library link opens its group on the incoming page. Keep groups that
      // were already open steady when following a category link.
      const group = sourceElement
        ?.closest(".nav-section")
        ?.querySelector("details");
      if (group && !group.open) {
        newDocument
          .querySelector("[data-initially-open]")
          ?.removeAttribute("data-initially-open");
      }
    }
  );
  document.addEventListener(
    "toggle",
    ({ target }) => {
      if (
        target instanceof HTMLDetailsElement &&
        target.matches(".nav-section > details")
      ) {
        if (!target.open) {
          target.removeAttribute("data-initially-open");
        } else if (!target.hasAttribute("data-initially-open")) {
          revealSection(target.closest(".nav-section"), true);
        }
      }
      if (
        target instanceof HTMLDialogElement &&
        target.open &&
        target.id === "navigation-menu"
      ) {
        revealActiveLibrary(target);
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
    const filter = () => select && updateCategory(path, select.value);
    filter();
    window.addEventListener(CATALOG_CATEGORY_CHANGE, filter);
    const rail = document.querySelector(".workspace-rail");
    if (rail) {
      revealActiveLibrary(rail);
    }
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
