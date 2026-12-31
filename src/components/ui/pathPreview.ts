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

  function dismiss() {
    clearTimeout(timer);
    active?.removeAttribute("aria-describedby");
    if (active instanceof HTMLButtonElement) {
      active.setAttribute("aria-expanded", "false");
    }
    active = null;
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
    const cell = row.querySelector<HTMLElement>(".entry-path, .col-location");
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
      // Reopen the shared popover to give it the new row as its anchor.
      dismiss();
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
    // A tap on the last result can use the blank space below the list.
    hint.toggleAttribute(
      "data-below",
      trigger !== link && !row.parentElement?.nextElementSibling
    );
    if (!hint.matches(":popover-open")) {
      hint.showPopover({ source: row });
    }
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
  // Focusing a tapped button can also scroll the page. The preview follows it.
  viewport.addEventListener("scroll", dismiss, { signal });
  window.addEventListener("resize", dismiss, { signal });
  return () => {
    controller.abort();
    dismiss();
    hint.remove();
  };
}
