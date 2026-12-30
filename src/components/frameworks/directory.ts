import { CATALOG_CATEGORY_CHANGE } from "../../lib/navigation";
import { referenceQuery } from "../../lib/referenceQuery";

// PowerShell and Registry exports can spell the same hive differently.
function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll("hkey_local_machine", "hklm")
    .replaceAll("hkey_current_user", "hkcu")
    .replaceAll("hklm:", "hklm")
    .replaceAll("hkcu:", "hkcu");
}

function setup(root: HTMLElement) {
  const form = root.querySelector("form");
  const input = form?.querySelector("input");
  const category = form?.querySelector<HTMLSelectElement>(
    "[data-category-select]"
  );
  const platform = form?.querySelector<HTMLSelectElement>('[name="platform"]');
  const scope = form?.querySelector<HTMLSelectElement>('[name="scope"]');
  const operation =
    form?.querySelector<HTMLSelectElement>('[name="operation"]');
  const operationField = operation?.closest("label");
  const reset = root.querySelector<HTMLButtonElement>("[data-reset]");
  const status = root.querySelector<HTMLElement>('[role="status"]');
  const empty = root.querySelector<HTMLElement>(".framework-empty");
  if (!(
    input &&
    category &&
    reset &&
    form &&
    status &&
    empty &&
    operation &&
    operationField &&
    platform &&
    scope
  )) {
    return;
  }
  const controls = [input, category, platform, scope, operation];
  const profiles = [
    ...root.querySelectorAll<HTMLElement>("[data-profile]"),
  ].map((section) => {
    const group = section.querySelector<HTMLElement>(".framework-matches");
    if (!group) {
      throw new Error("Missing framework findings");
    }
    const matches = [...group.querySelectorAll<HTMLElement>("[data-kind]")].map(
      (row) => {
        const indicators = row.dataset.indicators?.split("\n") ?? [];
        const haystack = normalize(
          [section.dataset.profile, row.textContent, ...indicators].join(" ")
        );
        return { row, indicators, haystack, code: row.querySelector("code") };
      }
    );
    return { section, group, matches };
  });
  const update = () => {
    const terms = referenceQuery(normalize(input.value)).terms;
    const filtered = controls.some((control) => control.value.trim());
    root.toggleAttribute("data-filtered", filtered);
    reset.hidden = !filtered;
    operationField.hidden = category.value !== "registry";
    let count = 0;
    let total = 0;
    for (const { section, group, matches } of profiles) {
      let visible = 0;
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
        if (filtered && code) {
          code.textContent =
            indicators.find((s) =>
              terms.some((term) => normalize(s).includes(term))
            ) ?? indicators[0];
        }
      }
      group.hidden = !filtered;
      section.hidden = !visible;
      if (visible) {
        count++;
      }
      total += visible;
    }
    empty.hidden = total > 0;
    status.textContent = `${count} framework${count === 1 ? "" : "s"} · ${total} finding${total === 1 ? "" : "s"}`;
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
  form.addEventListener("input", change);
  form.addEventListener("submit", (event) => event.preventDefault());
  reset.addEventListener("click", () => {
    form.reset();
    change();
    input.focus();
  });
  restore(true);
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
  if (root) {
    setup(root);
  }
});
