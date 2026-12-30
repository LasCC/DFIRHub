import { normalize, queryTerms } from "./search";

function setup(root: HTMLElement) {
  const search = root.querySelector<HTMLInputElement>("input");
  const type = root.querySelector("select");
  const targets = root.querySelector<HTMLButtonElement>("[data-target-only]");
  const targetOnly = () => targets?.getAttribute("aria-pressed") === "true";
  const showTargets = (only: boolean) => {
    targets?.setAttribute("aria-pressed", String(only));
    const url = new URL(window.location.href);
    if (only) {
      url.searchParams.set("scope", "target");
    } else {
      url.searchParams.delete("scope");
    }
    history.replaceState(history.state, "", url);
  };
  const counter = root.querySelector<HTMLElement>("[data-total]");
  const position = root.querySelector<HTMLElement>("[data-position]");
  const empty = root.querySelector<HTMLElement>("[data-empty]");
  const back = root.querySelector<HTMLButtonElement>("[data-back]");
  const prev = root.querySelector<HTMLButtonElement>('[data-step="-1"]');
  const next = root.querySelector<HTMLButtonElement>('[data-step="1"]');
  if (!(
    search &&
    type &&
    counter &&
    position &&
    empty &&
    back &&
    prev &&
    next
  )) {
    return;
  }
  const items = [
    ...root.querySelectorAll<HTMLAnchorElement>(".finding-option"),
  ].map((link) => {
    const title = root.querySelector<HTMLElement>(
      "#" + CSS.escape(link.hash.slice(1))
    );
    const article = title?.closest("article");
    if (!(title && article)) {
      throw new Error("Missing framework finding");
    }
    const values = [
      ...article.querySelectorAll<HTMLButtonElement>(
        '[data-copy-label="Indicator"]'
      ),
    ];
    const types = link.dataset.types?.split(" ") ?? [];
    const text = normalize(
      [types.join(" "), link.textContent, article.textContent].join(" ")
    );
    return { link, article, title, types, text, values };
  });
  let results = items;
  let active = items[0];
  const select = (item: typeof active | undefined, open: boolean) => {
    root.toggleAttribute("data-selected", open && !!item);
    root.toggleAttribute("data-empty-results", !item);
    for (const entry of items) {
      entry.article.hidden = entry !== item;
      if (entry === item) {
        entry.link.setAttribute("aria-current", "true");
      } else {
        entry.link.removeAttribute("aria-current");
      }
    }
    if (!item) {
      return;
    }
    active = item;
    const i = results.indexOf(item);
    position.textContent = `${i + 1} of ${results.length}`;
    prev.disabled = i <= 0;
    next.disabled = i === results.length - 1;
    const list = item.link.closest("nav");
    if (list && list.clientHeight) {
      const offset =
        item.link.getBoundingClientRect().top -
        list.getBoundingClientRect().top;
      if (offset < 0 || offset + item.link.offsetHeight > list.clientHeight) {
        list.scrollTop +=
          offset - (list.clientHeight - item.link.offsetHeight) / 2;
      }
    }
  };
  const navigate = (item: typeof active) => {
    history.replaceState(history.state, "", item.link.hash);
    select(item, true);
    if (back.offsetWidth) {
      item.title.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
  };
  const filter = () => {
    root
      .querySelector("[data-clear]")
      ?.classList.toggle("hidden", !search.value);
    const terms = queryTerms(search.value);
    results = items.filter((item) => {
      item.link.hidden = !!(
        (targetOnly() && item.link.dataset.scope !== "Target") ||
        (type.value && !item.types.includes(type.value)) ||
        !terms.every((term) => item.text.includes(term))
      );
      for (const value of item.values) {
        const text = normalize(value.dataset.copy ?? "");
        value.toggleAttribute(
          "data-hit",
          terms.some((term) => !!term && text.includes(term))
        );
      }
      return !item.link.hidden;
    });
    counter.textContent = String(results.length);
    empty.hidden = results.length > 0;
    return results.includes(active) ? active : results[0];
  };
  const browse = () => {
    if (location.hash) {
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search
      );
    }
    select(filter(), false);
  };
  const reset = () => {
    search.value = "";
    type.value = "";
    showTargets(false);
    browse();
    search.focus();
  };
  const restore = () => {
    const requested = items.find((item) => item.link.hash === location.hash);
    const targetScope =
      new URLSearchParams(location.search).get("scope") === "target";
    targets?.setAttribute("aria-pressed", String(targetScope));
    if (requested) {
      search.value = "";
      type.value = "";
      if (targetScope && requested.link.dataset.scope !== "Target") {
        showTargets(false);
      }
    }
    const fallback = filter();
    select(requested ?? fallback, !!requested);
    if (requested) {
      requested.title.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    }
  };
  root.querySelector("[data-clear]")?.addEventListener("click", () => {
    search.value = "";
    browse();
    search.focus();
  });
  search.addEventListener("input", browse);
  type.addEventListener("change", browse);
  targets?.addEventListener("click", () => {
    showTargets(!targetOnly());
    browse();
  });
  root.querySelector("[data-clear-search]")?.addEventListener("click", reset);
  for (const item of items) {
    item.link.addEventListener("click", (event) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      event.preventDefault();
      navigate(item);
    });
  }
  prev.addEventListener("click", () =>
    navigate(results[results.indexOf(active) - 1])
  );
  next.addEventListener("click", () =>
    navigate(results[results.indexOf(active) + 1])
  );
  back.addEventListener("click", () => {
    browse();
    active.link.focus();
  });
  restore();
  root.setAttribute("data-ready", "");
  window.addEventListener("hashchange", restore);
  document.addEventListener(
    "astro:before-swap",
    () => window.removeEventListener("hashchange", restore),
    { once: true }
  );
}

document.addEventListener("astro:page-load", () => {
  const root = document.querySelector<HTMLElement>("[data-explorer]");
  if (root) {
    setup(root);
  }
});
