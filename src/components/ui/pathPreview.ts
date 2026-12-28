const AFTER_SEPARATOR = /(?<=[\\/])/u;

// One popover per table, including when a filter moves existing rows between
// the grid and list. The top layer keeps long paths outside the scroll clip.
export function bindPathPreview(viewport: HTMLElement) {
  const hint = document.createElement("code");
  hint.className = "path-preview";
  hint.popover = "manual";
  hint.id = "table-path-preview";
  hint.setAttribute("role", "tooltip");
  document.body.append(hint);
  const controller = new AbortController();
  const { signal } = controller;
  let active: HTMLElement | null = null;
  let timer: number | undefined;
  const rowOf = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement>("[data-full-path]")
      : null;

  function clearTrigger() {
    active?.removeAttribute("aria-describedby");
    if (active instanceof HTMLButtonElement) {
      active.setAttribute("aria-expanded", "false");
    }
    active = null;
  }

  function dismiss() {
    clearTimeout(timer);
    clearTrigger();
    if (hint.matches(":popover-open")) {
      hint.hidePopover();
    }
  }

  function show(link: HTMLElement, trigger = link) {
    const path = link.dataset.fullPath;
    if (!path || !viewport.contains(link)) {
      return;
    }
    const row = link.closest("tr") ?? link;
    const cell = row.querySelector<HTMLElement>(
      ".entry-path, .entry-summary, .entry-detail, .col-location"
    );
    // A fully readable, unabbreviated path doesn't need a second label.
    if (
      trigger === link &&
      cell?.clientWidth &&
      cell.scrollWidth <= cell.clientWidth &&
      cell.textContent === path &&
      [...cell.children].every((part) => part.scrollWidth <= part.clientWidth)
    ) {
      dismiss();
      return;
    }
    if (active !== trigger) {
      clearTrigger();
    }
    active = trigger;
    trigger.setAttribute("aria-describedby", hint.id);
    if (trigger instanceof HTMLButtonElement) {
      trigger.setAttribute("aria-expanded", "true");
    }
    // Let long paths wrap between folders before breaking a filename.
    hint.replaceChildren(
      ...path
        .split(AFTER_SEPARATOR)
        .flatMap((part) => [part, document.createElement("wbr")])
    );
    if (!hint.matches(":popover-open")) {
      hint.showPopover();
    }

    const rect = row.getBoundingClientRect();
    const start = cell?.getBoundingClientRect().left || rect.left;
    const left = Math.min(
      start - 12,
      document.documentElement.clientWidth - hint.offsetWidth - 10
    );
    const above = rect.top - hint.offsetHeight - 3;
    const below = rect.bottom + 3;
    const bottom = innerHeight - hint.offsetHeight - 10;
    // A tap on the last result can use the blank space below the list.
    const useBelow =
      trigger !== link &&
      !row.parentElement?.nextElementSibling &&
      below <= bottom;
    const top = above < 10 || useBelow ? below : above;
    hint.style.left = `${Math.max(10, left)}px`;
    hint.style.top = `${Math.max(10, Math.min(top, bottom))}px`;
  }

  document.addEventListener(
    "click",
    ({ target }) => {
      const toggle =
        target instanceof Element &&
        target.closest<HTMLButtonElement>(".path-toggle");
      if (toggle && viewport.contains(toggle) && active !== toggle) {
        const link = rowOf(toggle.previousElementSibling);
        if (link) {
          clearTimeout(timer);
          show(link, toggle);
        }
      } else if (active instanceof HTMLButtonElement) {
        dismiss();
      }
    },
    { signal }
  );
  viewport.addEventListener(
    "pointerover",
    (event) => {
      const row = rowOf(event.target);
      if (
        !row ||
        event.pointerType === "touch" ||
        row === rowOf(event.relatedTarget)
      ) {
        return;
      }
      clearTimeout(timer);
      if (active) {
        show(row);
      } else {
        timer = window.setTimeout(() => show(row), 150);
      }
    },
    { signal }
  );
  viewport.addEventListener(
    "pointerout",
    (event) => {
      if (
        event.pointerType !== "touch" &&
        rowOf(event.target) !== rowOf(event.relatedTarget)
      ) {
        clearTimeout(timer);
        timer = window.setTimeout(dismiss, 120);
      }
    },
    { signal }
  );
  viewport.addEventListener(
    "focusin",
    (event) => {
      const link = rowOf(event.target);
      if (!link) {
        return;
      }
      clearTimeout(timer);
      // Focus can scroll the row into view before the next paint.
      requestAnimationFrame(() => {
        if (!signal.aborted && link.matches(":focus-visible")) {
          show(link);
        }
      });
    },
    { signal }
  );
  viewport.addEventListener("focusout", dismiss, { signal });
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && active) {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
    },
    { signal, capture: true }
  );
  document.addEventListener("scroll", dismiss, { signal, capture: true });
  window.addEventListener("resize", dismiss, { signal });
  return () => {
    controller.abort();
    dismiss();
    hint.remove();
  };
}
