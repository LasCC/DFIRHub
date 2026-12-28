import { Command } from "lucide-react";

import { useIsMac } from "@/hooks/useIsMac";

export function ShortcutModifier() {
  const isMac = useIsMac();
  return isMac ? (
    <Command
      aria-hidden="true"
      className="shrink-0"
      size={13}
      strokeWidth={2.25}
    />
  ) : (
    <span>Ctrl</span>
  );
}
