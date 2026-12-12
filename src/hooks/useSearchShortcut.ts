import { useEffect } from "react";

interface SearchShortcut {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shiftKey?: boolean;
}

export function useSearchShortcut({
  open,
  onOpenChange,
  shiftKey = false,
}: SearchShortcut) {
  useEffect(() => {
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
      if (
        event.repeat ||
        (!open &&
          document.querySelector(
            'dialog[open], [role="dialog"][data-state="open"]'
          ))
      ) {
        return;
      }
      onOpenChange(!open);
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [open, onOpenChange, shiftKey]);
}
