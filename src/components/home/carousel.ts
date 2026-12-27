import { startShaderBackground } from "./shader";

const ROTATE_MS = 5000;

export function startCarousel(root: HTMLElement) {
  const arc = root.querySelector<HTMLElement>(".arc");
  const markers = [...root.querySelectorAll<HTMLAnchorElement>("[data-topic]")];
  const groups = root.querySelectorAll<HTMLElement>("[data-examples]");
  const button = root.querySelector<HTMLButtonElement>(".motion");
  const field = root.querySelector<HTMLElement>("evidence-field");
  const input = root.querySelector<HTMLInputElement>("#home-search");
  if (!(arc && field && button && input && markers.length)) {
    return;
  }
  const defaultHint = input.placeholder;
  const shader = startShaderBackground(field, arc);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  const middle = Math.floor(markers.length / 2);
  let timer: number | undefined;
  let visible = false;
  let paused = false;

  const select = (marker: HTMLAnchorElement) => {
    for (const link of markers) {
      link.toggleAttribute("data-active", link === marker);
    }
    for (const group of groups) {
      group.hidden = group.dataset.examples !== marker.dataset.topic;
    }
    const example = marker.dataset.example;
    input.placeholder = example ? `Search for ${example}` : defaultHint;
    const offset =
      marker === markers[middle] ? 0 : marker.offsetLeft - arc.clientWidth / 2;
    shader?.highlight(
      marker.style.getPropertyValue("--tint"),
      offset / arc.clientWidth,
      !motion.matches
    );
  };

  const rotate = () => {
    // Keep keyboard order aligned with the visible arc as it moves left.
    const first = markers.shift();
    if (!first) {
      return;
    }
    markers.push(first);
    arc.append(first);
    for (const [index, marker] of markers.entries()) {
      marker.toggleAttribute("data-wrapping", marker === first);
      marker.style.setProperty("--arc-slot", String(index - middle));
    }
    select(markers[middle]);
  };

  const schedule = () => {
    window.clearInterval(timer);
    if (signal.aborted) {
      return;
    }
    button.hidden = motion.matches;
    const running =
      visible &&
      !document.hidden &&
      !paused &&
      !motion.matches &&
      !root.querySelector(".lookup:focus-within");
    shader?.setRunning(running);
    if (
      running &&
      !root.querySelector("a:focus, .arc:hover, [data-examples]:hover")
    ) {
      timer = window.setInterval(rotate, ROTATE_MS);
    }
  };

  for (const marker of markers) {
    marker.addEventListener(
      "pointerenter",
      (event) => {
        if (
          event.pointerType !== "touch" &&
          !root.querySelector("[data-examples] a:focus")
        ) {
          select(marker);
        }
      },
      { signal }
    );
    marker.addEventListener("focus", () => select(marker), { signal });
  }
  arc.addEventListener(
    "keydown",
    (event) => {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
      ) {
        return;
      }
      event.preventDefault();
      const index = markers.indexOf(event.target as HTMLAnchorElement);
      const step = event.key === "ArrowRight" ? 1 : -1;
      markers[(index + step + markers.length) % markers.length].focus();
    },
    { signal }
  );
  button.addEventListener(
    "click",
    () => {
      paused = !paused;
      button.toggleAttribute("data-paused", paused);
      button.setAttribute(
        "aria-label",
        paused ? "Play animation" : "Pause animation"
      );
      schedule();
    },
    { signal }
  );
  for (const area of [arc, ...groups]) {
    area.addEventListener("pointerenter", schedule, { signal });
    area.addEventListener("pointerleave", schedule, { signal });
  }
  root.addEventListener("focusin", schedule, { signal });
  root.addEventListener("focusout", () => queueMicrotask(schedule), { signal });
  document.addEventListener("visibilitychange", schedule, { signal });
  motion.addEventListener("change", schedule, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  visibility.observe(arc);
  select(markers[middle]);
  schedule();

  return () => {
    controller.abort();
    window.clearInterval(timer);
    visibility.disconnect();
    shader?.stop();
  };
}
