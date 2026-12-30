import { CATALOG_CATEGORY_CHANGE } from "../../lib/navigation";
import { normalize, queryTerms } from "./search";

function setup(root: HTMLElement) {
  const form = root.querySelector("form");
  const input = form?.querySelector("input");
  const clear = form?.querySelector<HTMLButtonElement>("[data-clear]");
  const category = form?.querySelector<HTMLSelectElement>(
    "[data-category-select]"
  );
  const platform = form?.querySelector<HTMLSelectElement>('[name="platform"]');
  const scope = form?.querySelector<HTMLSelectElement>('[name="scope"]');
  const operation = root.querySelector<HTMLSelectElement>('[name="operation"]');
  const operationField = operation?.closest("label");
  const reset = root.querySelector<HTMLButtonElement>("[data-reset]");
  const status = root.querySelector<HTMLElement>('[role="status"]');
  const targetExport = root.querySelector<HTMLElement>("[data-target-export]");
  const empty = root.querySelector<HTMLElement>(".framework-empty");
  if (!(
    input &&
    clear &&
    category &&
    reset &&
    form &&
    status &&
    targetExport &&
    empty &&
    operation &&
    operationField &&
    platform &&
    scope
  )) {
    return;
  }
  const controls = [input, category, platform, scope, operation];
  const registryActions = new Set(
    [...root.querySelectorAll<HTMLElement>("[data-operation]")].map(
      (row) => row.dataset.operation
    )
  );
  const profiles = [
    ...root.querySelectorAll<HTMLElement>("[data-profile]"),
  ].map((section) => {
    const group = section.querySelector<HTMLElement>(".framework-matches");
    if (!group) {
      throw new Error("Missing framework findings");
    }
    const matches = [
      ...group.querySelectorAll<HTMLAnchorElement>("[data-kind]"),
    ].map((row) => {
      const indicators = row.dataset.indicators?.split("\n") ?? [];
      const haystack = normalize(
        [
          section.dataset.profile,
          row.dataset.input,
          row.querySelector(".shortcut")?.textContent,
          row.querySelector(".result")?.textContent,
          ...indicators,
        ].join(" ")
      );
      return { row, indicators, haystack, code: row.querySelector("code") };
    });
    const counter = section.querySelector<HTMLElement>("[data-count-label]");
    return {
      section,
      profile: section.querySelector<HTMLAnchorElement>("h2 a"),
      counter,
      summary: counter?.textContent ?? "",
      matches,
    };
  });
  const update = () => {
    const terms = queryTerms(input.value);
    const filtered = controls.some((control) => control.value.trim());
    root.toggleAttribute("data-filtering", filtered);
    clear.classList.toggle("hidden", !input.value);
    reset.hidden = !filtered;
    const targetOnly = scope.value === "target";
    targetExport.hidden = !targetOnly;
    const scopeQuery = targetOnly ? "?scope=target" : "";
    // Keep an active filter from a saved URL visible so it can be cleared.
    operationField.hidden =
      category.value !== "registry" ||
      (registryActions.size < 2 && !operation.value);
    let count = 0;
    let total = 0;
    for (const { section, profile, counter, matches, summary } of profiles) {
      let visible = 0;
      if (profile && profile.search !== scopeQuery) {
        profile.setAttribute("href", profile.pathname + scopeQuery);
      }
      for (const { row, indicators, haystack, code } of matches) {
        const data = row.dataset;
        row.hidden = Boolean(
          (category.value &&
            category.value !== data.kind &&
            !data.also?.split(" ").includes(category.value)) ||
          (platform.value && platform.value !== data.platform) ||
          (scope.value && scope.value !== data.scope) ||
          (operation.value &&
            (operation.value === "read"
              ? data.operation !== "read"
              : !data.operation?.includes(operation.value))) ||
          !terms.every((term) => haystack.includes(term))
        );
        if (row.hidden) {
          continue;
        }
        visible++;
        if (row.search !== scopeQuery) {
          row.setAttribute("href", row.pathname + scopeQuery + row.hash);
        }
        if (filtered && code) {
          code.textContent =
            indicators.find((s) =>
              terms.some((term) => normalize(s).includes(term))
            ) ?? indicators[0];
        }
      }
      if (counter) {
        counter.textContent = filtered
          ? `${visible} ${visible === 1 ? "match" : "matches"}`
          : summary;
      }
      section.hidden = !visible;
      if (visible) {
        count++;
      }
      total += visible;
    }
    empty.hidden = total > 0;
    status.textContent = `${total} finding${total === 1 ? "" : "s"} in ${count} framework${count === 1 ? "" : "s"}`;
    window.dispatchEvent(new Event(CATALOG_CATEGORY_CHANGE));
  };
  const change = () => {
    if (category.value !== "registry") {
      operation.value = "";
    }
    const url = new URL(window.location.href);
    for (const { name, value } of controls) {
      if (value.trim()) {
        url.searchParams.set(name, value.trim());
      } else {
        url.searchParams.delete(name);
      }
    }
    history.replaceState(history.state, "", url);
    update();
  };
  const filter = () => {
    change();
    if (root.getBoundingClientRect().top < 0) {
      root.scrollIntoView({ behavior: "instant" });
    }
  };
  const restore = (initial = false) => {
    const params = new URLSearchParams(window.location.search);
    for (const control of controls) {
      if (initial && control.value) {
        continue;
      }
      control.value = params.get(control.name) ?? "";
      if (!control.value) {
        control.value = "";
      }
    }
    change();
  };
  clear.addEventListener("click", () => {
    input.value = "";
    filter();
    input.focus();
  });
  form.addEventListener("input", filter);
  operation.addEventListener("input", filter);
  form.addEventListener("submit", (event) => event.preventDefault());
  reset.addEventListener("click", () => {
    form.reset();
    filter();
    input.focus();
  });
  restore(true);
  root.setAttribute("data-ready", "");
  const onPop = () => restore();
  window.addEventListener("popstate", onPop);
  document.addEventListener(
    "astro:before-swap",
    () => window.removeEventListener("popstate", onPop),
    { once: true }
  );
}

document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>("[data-frameworks]");
  if (root && !root.hasAttribute("data-ready")) {
    setup(root);
  }
});
