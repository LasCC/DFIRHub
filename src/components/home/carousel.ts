import { hasOpenDialog } from "../layout/keyboardNavigation";
import { startShaderBackground } from "./shader";

const ROTATE_MS = 5000;

export function startCarousel(root: HTMLElement) {
  const arc = root.querySelector<HTMLElement>(".arc");
  const markers = [...root.querySelectorAll<HTMLAnchorElement>("[data-topic]")];
  const groups = root.querySelectorAll<HTMLElement>("[data-examples]");
  const button = root.querySelector<HTMLButtonElement>(".motion");
  const lookup = root.querySelector<HTMLElement>(".lookup");
  const field = root.querySelector<HTMLElement>("evidence-field");
  const input = root.querySelector<HTMLInputElement>("#home-search");
  if (!(arc && field && button && lookup && input && markers.length)) {
    return;
  }
  const defaultHint = input.placeholder;
  const searchIsland = input.closest("astro-island");
  const shader = startShaderBackground(field, arc);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController();
  const { signal } = controller;
  // An even row straddles the center. Keep the glow on the selected icon.
  const center = (markers.length - 1) / 2;
  const middle = Math.round(center);
  const preview = import.meta.env.DEV && root.closest("[data-arrangement]");
  const spotlight = preview && preview.hasAttribute("data-spotlight");
  arc.style.setProperty("--cycle", `${ROTATE_MS}ms`);
  let current = markers[middle];
  let timer: number | undefined;
  let visible = false;
  let paused = false;
  let pointing = Boolean(
    root.querySelector(".arc:hover, .lookup:hover, [data-examples]:hover")
  );
  let dialogOpen = hasOpenDialog();

  // Astro signals hydration as React schedules its first render. Give that
  // render a paint before changing the server-rendered placeholder.
  let searchReady = !searchIsland?.hasAttribute("ssr");
  const updateHint = () => {
    if (!searchReady || signal.aborted) {
      return;
    }
    const example = current.dataset.example;
    input.placeholder = example ? `Search for ${example}` : defaultHint;
  };
  const searchHydrated = () => {
    searchReady = true;
    updateHint();
  };
  searchIsland?.addEventListener(
    "astro:hydrate",
    () => requestAnimationFrame(() => window.setTimeout(searchHydrated, 0)),
    { once: true, signal }
  );

  const select = (marker: HTMLAnchorElement, animate = true) => {
    current.removeAttribute("data-active");
    marker.dataset.active = "";
    current = marker;
    for (const group of groups) {
      group.hidden = group.dataset.examples !== marker.dataset.topic;
    }
    updateHint();
    const tint = marker.style.getPropertyValue("--tint");
    const secondary = marker.style.getPropertyValue("--secondary-tint");
    const index = markers.indexOf(marker);
    let position = (index - center) / markers.length;
    // Sample the visible slot on selection, including mobile and orbital
    // positions. A rotating row's new middle is still sliding into place.
    if (preview && (spotlight || index !== middle)) {
      const track = arc.getBoundingClientRect();
      const target = marker.getBoundingClientRect();
      position =
        (target.left + target.width / 2 - track.left) / track.width - 0.5;
    }
    if (shader) {
      shader.highlight(
        tint,
        secondary,
        position,
        animate && !motion.matches && !paused
      );
    } else {
      field.style.setProperty("--tint", tint);
      field.style.setProperty("--secondary-tint", secondary);
      field.style.setProperty("--focus", String(position));
    }
  };

  const rotate = () => {
    // Let the spotlight travel between fixed targets on non-linear tracks.
    if (spotlight) {
      select(markers[(markers.indexOf(current) + 1) % markers.length]);
      return;
    }
    // Recycle the leftmost link on the right so Tab follows the visible order.
    const first = markers.shift();
    if (!first) {
      return;
    }
    markers.push(first);
    arc.append(first);
    first.dataset.wrapping = "";
    for (const [index, marker] of markers.entries()) {
      marker.style.setProperty("--position", String(index - center));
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
      !dialogOpen &&
      !lookup.matches(":focus-within");
    shader?.setRunning(running);
    const playing = running && !pointing && !root.querySelector("a:focus");
    arc.toggleAttribute("data-playing", playing);
    if (playing) {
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
    marker.addEventListener("focus", () => select(marker, false), { signal });
    const finishWrap = (event: AnimationEvent) => {
      if (event.target === marker) {
        marker.removeAttribute("data-wrapping");
      }
    };
    marker.addEventListener("animationend", finishWrap, { signal });
    marker.addEventListener("animationcancel", finishWrap, { signal });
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
  // Pointer events include a held touch without leaving a sticky :hover on tap.
  const trackPointer = (event: PointerEvent) => {
    pointing = event.type === "pointerenter";
    schedule();
  };
  for (const area of [arc, lookup, ...groups]) {
    area.addEventListener("pointerenter", trackPointer, { signal });
    area.addEventListener("pointerleave", trackPointer, { signal });
  }
  root.addEventListener("focusin", schedule, { signal });
  root.addEventListener("focusout", () => queueMicrotask(schedule), { signal });
  document.addEventListener("visibilitychange", schedule, { signal });
  const syncDialogs = () => {
    const open = hasOpenDialog();
    if (open !== dialogOpen) {
      dialogOpen = open;
      schedule();
    }
  };
  document.addEventListener("toggle", syncDialogs, { capture: true, signal });
  // Search mounts in a body portal. The header can remove the navigation or
  // shortcuts dialog before its closing toggle event reaches the document.
  const dialogs = new MutationObserver(syncDialogs);
  dialogs.observe(document.body, { childList: true });
  const header = document
    .querySelector(".landing-bar")
    ?.closest("astro-island");
  if (header) {
    dialogs.observe(header, { childList: true, subtree: true });
  }
  motion.addEventListener("change", schedule, { signal });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  visibility.observe(arc);
  select(current, false);
  schedule();

  return () => {
    controller.abort();
    window.clearInterval(timer);
    arc.removeAttribute("data-playing");
    dialogs.disconnect();
    visibility.disconnect();
    shader?.stop();
  };
}
