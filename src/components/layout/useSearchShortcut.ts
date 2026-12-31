import { useEffect } from "react";

import { onSearchShortcut } from "./keyboardNavigation";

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
  useEffect(
    () =>
      onSearchShortcut(
        () => open,
        () => onOpenChange(!open),
        shiftKey
      ),
    [open, onOpenChange, shiftKey]
  );
}
