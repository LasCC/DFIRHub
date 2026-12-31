// Give keyboard users a scroll target only when there are hidden rows.
export function observeScrollFrame(frame: HTMLElement | null) {
  const viewport = frame?.querySelector<HTMLElement>("[data-scroll-focus]");
  if (!viewport) {
    return;
  }

  const resize = () => {
    const index = viewport.scrollHeight > viewport.clientHeight + 1 ? 0 : -1;
    if (viewport.tabIndex !== index) {
      viewport.tabIndex = index;
    }
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  // The viewport contains either one table or individually filterable rows.
  for (const child of viewport.children) {
    observer.observe(child);
  }
  return () => observer.disconnect();
}
