import { announce } from "@/lib/announce";
import { NAV_PREFIX, NAV_SHORTCUTS } from "@/lib/navigation";

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      target.isContentEditable)
  );
}

export function plainShortcutKey(event: KeyboardEvent): string {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    (event.shiftKey && event.key !== "?" && event.key !== "/") ||
    isTypingTarget(event.target)
  ) {
    return "";
  }
  return event.key.toLowerCase();
}

export function hasOpenDialog() {
  return Boolean(document.querySelector("dialog[open]"));
}

export function onSearchShortcut(
  isOpen: () => boolean,
  toggle: () => void,
  shiftKey = false
) {
  const handleKeyDown = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.shiftKey !== shiftKey ||
      !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== "k"
    ) {
      return;
    }

    // Capture before Monaco handles Cmd+Shift+K as Delete Line.
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat || (!isOpen() && hasOpenDialog())) {
      return;
    }
    toggle();
  };
  document.addEventListener("keydown", handleKeyDown, true);
  return () => document.removeEventListener("keydown", handleKeyDown, true);
}

export function installKeyboardNavigation() {
  const destinationByKey = new Map(
    NAV_SHORTCUTS.map(({ href, keys }) => [keys[1], href])
  );
  let isKeyboardUser = false;

  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      isKeyboardUser = true;
      document.body.classList.add("keyboard-navigation");
    }
  });

  document.addEventListener("mousedown", () => {
    isKeyboardUser = false;
    document.body.classList.remove("keyboard-navigation");
  });

  document.addEventListener("keydown", (e) => {
    const key = plainShortcutKey(e);
    if (!key && e.key !== "Escape") {
      return;
    }

    if (key === "?") {
      const help = document.querySelector<HTMLDialogElement>(
        "#keyboard-shortcuts"
      );
      if (help && (help.open || !hasOpenDialog())) {
        e.preventDefault();
        if (help.open) {
          help.close();
        } else {
          help.showModal();
        }
      }
      return;
    }

    if (hasOpenDialog()) {
      return;
    }

    if (key === "/") {
      e.preventDefault();
      const searchInput = document.querySelector<HTMLInputElement>(
        "[data-search-input]"
      );
      const searchTrigger = document.querySelector<HTMLButtonElement>(
        "[data-search-trigger]"
      );

      if (searchInput) {
        searchInput.focus();
      } else if (searchTrigger) {
        searchTrigger.click();
      }
      announce("Search focused");
    }

    if (key === NAV_PREFIX && !e.repeat) {
      const handleSecondKey = (secondEvent: KeyboardEvent) => {
        const destination = destinationByKey.get(plainShortcutKey(secondEvent));
        if (destination) {
          secondEvent.preventDefault();
          window.location.href = destination;
        }
      };

      document.addEventListener("keydown", handleSecondKey, {
        once: true,
        signal: AbortSignal.timeout(1000),
      });
    }

    if (e.key === "Escape" && !document.querySelector(":popover-open")) {
      const active = document.activeElement;
      if (active instanceof HTMLElement) {
        active.blur();
      }
    }

    if (key === "j" || key === "k") {
      const focusableItems = [
        ...document.querySelectorAll<HTMLElement>(
          '[role="option"], [data-artifact-link]'
        ),
      ].filter((element) => element.checkVisibility());

      if (focusableItems.length > 0) {
        const currentIndex = focusableItems.indexOf(
          document.activeElement as HTMLElement
        );

        const count = focusableItems.length;
        const nextIndex =
          key === "j"
            ? (currentIndex + 1) % count
            : currentIndex <= 0
              ? count - 1
              : currentIndex - 1;
        focusableItems[nextIndex]?.focus();
        e.preventDefault();
      }
    }
  });

  document.addEventListener("astro:page-load", () => {
    const mainContent = document.querySelector<HTMLElement>("#main-content");
    if (mainContent && isKeyboardUser) {
      mainContent.focus();
    }
  });
}
