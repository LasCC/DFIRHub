import { trackCopyPath, trackReferenceCopy } from "../../lib/analytics";
import { announce } from "../../lib/announce";

const COPIED_MS = 1500;
const feedbackTimers = new WeakMap<HTMLElement, number>();

function showCopied(button: HTMLElement) {
  window.clearTimeout(feedbackTimers.get(button));
  button.dataset.copied = "";
  const timer = window.setTimeout(() => {
    delete button.dataset.copied;
  }, COPIED_MS);
  feedbackTimers.set(button, timer);
}

// One delegated handler for every [data-copy] button that Astro pages render.
// React islands keep their own copy logic.
document.addEventListener("click", async (event) => {
  const button = (event.target as Element | null)?.closest<HTMLElement>(
    "[data-copy]"
  );
  if (!button || button.matches(":disabled")) {
    return;
  }
  const { copy: text = "", copyLabel } = button.dataset;
  const label = copyLabel ?? "Text";
  try {
    await navigator.clipboard.writeText(text);
    announce(`${label} copied to clipboard`);
  } catch {
    announce(`Could not copy the ${label.toLowerCase()}`);
    return;
  }
  // The user can change a filter while the clipboard write is pending.
  if (
    !button.matches(":disabled") &&
    button.dataset.copy === text &&
    button.dataset.copyLabel === copyLabel
  ) {
    showCopied(button);
  }
  const artifact = button.closest<HTMLElement>("[data-copy-artifact]")?.dataset
    .copyArtifact;
  if (artifact) {
    trackCopyPath(
      artifact,
      button.dataset.copyKind === "all" ? "all" : "single"
    );
  } else {
    trackReferenceCopy(
      button.dataset.copyKind ?? "single",
      button.dataset.copyFormat
    );
  }
});
