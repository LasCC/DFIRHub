import { bindPathPreview } from "./pathPreview";
import { observeScrollFrame } from "./scrollFrame";

// Only catalog and dashboard tables have sticky headings and path previews.
export function observeTableFrame(frame: HTMLElement | null) {
  const viewport = frame?.querySelector<HTMLElement>(".scroll-viewport");
  const header = viewport?.querySelector<HTMLElement>("[data-scroll-heading]");
  if (!frame || !viewport || !header) {
    return;
  }

  const stopFocus = observeScrollFrame(frame);
  const stopPreview = bindPathPreview(viewport);
  const catalog = frame.classList.contains("catalog-table");
  const resize = () => {
    if (catalog) {
      // The toolbar may wrap after a resize or a change to the filters.
      const start = frame.getBoundingClientRect().top + window.scrollY;
      frame.style.setProperty("--scroll-offset", `${Math.ceil(start)}px`);
    }
    frame.style.setProperty("--scroll-header", `${header.offsetHeight}px`);
  };
  // Measure before first paint. Subsequent changes to max-height can resize
  // the containing page, so keep layout writes outside observer delivery.
  resize();
  let pending = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(resize);
  });
  observer.observe(header);
  if (catalog) {
    observer.observe(viewport);
    const page = frame.closest(".workspace-page");
    if (page) {
      observer.observe(page);
    }
  }
  return () => {
    stopFocus?.();
    stopPreview();
    cancelAnimationFrame(pending);
    observer.disconnect();
  };
}
