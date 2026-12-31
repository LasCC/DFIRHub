import { trackCopyPath, trackReferenceCopy } from "../../lib/analytics";
import { announce } from "../../lib/announce";

const COPIED_MS = 1500;

// One delegated handler for every [data-copy] button that Astro pages render.
// React islands keep their own copy logic.
document.addEventListener("click", async (event) => {
  const button = (event.target as Element | null)?.closest<HTMLElement>(
    "[data-copy]"
  );
  if (!button) {
    return;
  }
  const text = button.dataset.copy ?? "";
  const label = button.dataset.copyLabel ?? "Text";
  try {
    await navigator.clipboard.writeText(text);
    announce(`${label} copied to clipboard`);
  } catch {
    announce(`Could not copy the ${label.toLowerCase()}`);
    return;
  }
  button.dataset.copied = "";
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
  setTimeout(() => {
    delete button.dataset.copied;
  }, COPIED_MS);
});
