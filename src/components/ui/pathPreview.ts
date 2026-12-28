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

  function dismiss() {
    clearTimeout(timer);
    active?.removeAttribute("aria-describedby");
    active = null;
    if (hint.matches(":popover-open")) {
      hint.hidePopover();
    }
  }

  function show(link: HTMLElement) {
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
      cell?.clientWidth &&
      cell.scrollWidth <= cell.clientWidth &&
      cell.textContent === path
    ) {
      dismiss();
      return;
    }
    if (active !== link) {
      active?.removeAttribute("aria-describedby");
    }
    active = link;
    link.setAttribute("aria-describedby", hint.id);
    hint.textContent = path;
    if (!hint.matches(":popover-open")) {
      hint.showPopover();
    }

    const rect = row.getBoundingClientRect();
    const start = cell?.getBoundingClientRect().left || rect.left;
    const left = Math.min(
      start - 12,
      document.documentElement.clientWidth - hint.offsetWidth - 10
    );
    const top =
      rect.bottom + hint.offsetHeight + 10 <= innerHeight
        ? rect.bottom + 3
        : rect.top - hint.offsetHeight - 3;
    hint.style.left = `${Math.max(10, left)}px`;
    hint.style.top = `${Math.max(10, top)}px`;
  }

  viewport.addEventListener(
    "pointerover",
    (event) => {
      const row = rowOf(event.target);
      if (!row || event.pointerType === "touch") {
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
      if (rowOf(event.target) !== rowOf(event.relatedTarget)) {
        clearTimeout(timer);
        timer = window.setTimeout(dismiss, 120);
      }
    },
    { signal }
  );
  hint.addEventListener("pointerenter", () => clearTimeout(timer), { signal });
  hint.addEventListener("pointerleave", dismiss, { signal });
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
