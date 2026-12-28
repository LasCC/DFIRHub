import { bindPathPreview } from "./pathPreview";

// The column headings stay inside the scrollport so they share its exact
// width, including on systems with a permanent scrollbar.
export function observeScrollFrame(frame: HTMLElement | null) {
  if (!frame) {
    return;
  }
  const viewport = frame.querySelector<HTMLElement>(".scroll-viewport");
  const content = viewport?.firstElementChild;
  if (!viewport || !content) {
    return;
  }

  const header = viewport.querySelector<HTMLElement>("[data-scroll-heading]");
  const removeHint = header ? bindPathPreview(viewport) : undefined;
  const footer = () => frame.parentElement?.querySelector(".directory-footer");
  const syncEdges = () => {
    const { scrollHeight, scrollTop, clientHeight } = viewport;
    // Give keyboard users a scroll target only when there are hidden rows.
    if (viewport.hasAttribute("data-scroll-focus")) {
      const index = scrollHeight > clientHeight + 1 ? 0 : -1;
      if (viewport.tabIndex !== index) {
        viewport.tabIndex = index;
      }
    }
    frame.toggleAttribute("data-above", scrollTop > 1);
    frame.toggleAttribute(
      "data-below",
      scrollHeight - clientHeight - scrollTop > 1
    );
  };

  const resize = () => {
    if (header) {
      // The toolbar may wrap after a resize or a change to the filters.
      const start = frame.getBoundingClientRect().top + window.scrollY;
      const reserved = footer()?.getBoundingClientRect().height ?? 0;
      frame.style.setProperty(
        "--scroll-offset",
        `${Math.ceil(start + reserved)}px`
      );
      frame.style.setProperty("--scroll-header", `${header.offsetHeight}px`);
    }
    syncEdges();
  };
  // Measure before first paint. Subsequent changes to max-height can resize
  // the containing page, so keep layout writes outside observer delivery.
  resize();
  let pending = 0;
  const observer = new ResizeObserver(() => {
    if (!header) {
      syncEdges();
      return;
    }
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(resize);
  });
  observer.observe(viewport);
  if (viewport instanceof HTMLUListElement) {
    // Filters and disclosures change the height of individual evidence rows.
    for (const row of viewport.children) {
      observer.observe(row);
    }
  } else {
    observer.observe(content);
  }
  if (header) {
    observer.observe(header);
    const page = frame.closest(".workspace-page");
    if (page) {
      observer.observe(page);
    }
    const pager = footer();
    if (pager) {
      observer.observe(pager);
    }
  }
  viewport.addEventListener("scroll", syncEdges, { passive: true });
  return () => {
    removeHint?.();
    cancelAnimationFrame(pending);
    observer.disconnect();
    viewport.removeEventListener("scroll", syncEdges);
  };
}
