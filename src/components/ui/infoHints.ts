// Use the top layer so a hint can escape clipped cards and scrolling panes.
// Delegate events so React can replace a panel after Astro's page-load event.
document.addEventListener("astro:page-load", () => {
  if (!document.querySelector(".info-hint")) {
    return;
  }

  const lifetime = new AbortController();
  const { signal } = lifetime;
  const listen = <K extends keyof DocumentEventMap>(
    type: K,
    handler: (event: DocumentEventMap[K]) => void,
    capture = false
  ) => document.addEventListener(type, handler, { capture, signal });

  let current: HTMLElement | null = null;
  let timer: number | undefined;
  const hintOf = (element: EventTarget | null) =>
    element instanceof Element
      ? element.closest<HTMLElement>(".info-hint")
      : null;

  function dismiss() {
    clearTimeout(timer);
    current?.querySelector<HTMLElement>(":popover-open")?.hidePopover();
    current = null;
  }

  function position() {
    const box = current?.querySelector<HTMLElement>('[role="tooltip"]');
    if (!current || !box) {
      return;
    }
    const { top, bottom, left, width } = current.getBoundingClientRect();
    if (bottom < 0 || top > window.innerHeight) {
      dismiss();
      return;
    }
    const x = left + (width - box.offsetWidth) / 2;
    const above = top - box.offsetHeight - 4;
    const y = above >= 10 ? above : bottom + 4;
    box.style.left = `${Math.max(10, Math.min(x, document.documentElement.clientWidth - box.offsetWidth - 10))}px`;
    box.style.top = `${Math.max(10, Math.min(y, window.innerHeight - box.offsetHeight - 10))}px`;
  }

  function show(hint: HTMLElement) {
    clearTimeout(timer);
    if (current === hint || !hint.isConnected) {
      return;
    }
    dismiss();
    const tooltip = hint.querySelector<HTMLElement>('[role="tooltip"]');
    if (!tooltip?.showPopover) {
      return;
    }
    current = hint;
    tooltip.showPopover();
    position();
  }

  listen("pointerover", (event) => {
    const hint = hintOf(event.target);
    if (!hint || event.pointerType === "touch") {
      return;
    }
    clearTimeout(timer);
    if (current !== hint) {
      timer = window.setTimeout(() => show(hint), 220);
    }
  });

  listen("pointerout", (event) => {
    const hint = hintOf(event.target);
    if (
      !hint ||
      event.pointerType === "touch" ||
      hint === hintOf(event.relatedTarget)
    ) {
      return;
    }
    clearTimeout(timer);
    // Allow the pointer to cross the narrow gap between the button and its hint.
    if (current === hint && !hint.matches(":focus-within")) {
      timer = window.setTimeout(dismiss, 160);
    }
  });

  listen("focusin", (event) => {
    const hint = hintOf(event.target);
    if (
      hint &&
      event.target instanceof Element &&
      event.target.matches(":focus-visible")
    ) {
      show(hint);
    } else if (hint !== current) {
      dismiss();
    }
  });

  listen("focusout", (event) => {
    if (current && hintOf(event.target) === current) {
      dismiss();
    }
  });

  listen("pointerdown", (event) => {
    if (hintOf(event.target) !== current) {
      dismiss();
    }
  });

  listen("click", (event) => {
    const hint = hintOf(event.target);
    if (
      !hint ||
      !(event.target instanceof Element && event.target.closest("button"))
    ) {
      return;
    }
    if (current === hint) {
      dismiss();
    } else {
      show(hint);
    }
  });

  listen(
    "keydown",
    (event) => {
      if (event.key === "Escape" && current) {
        // Close only the hint. The global Escape shortcut blurs the focused control.
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }
    },
    true
  );
  document.addEventListener(
    "astro:before-swap",
    () => {
      dismiss();
      lifetime.abort();
    },
    { once: true }
  );
  listen("scroll", position, true);
  window.addEventListener("resize", position, { signal });
});
