import { Command } from "lucide-react";

export function ShortcutModifier() {
  return (
    <>
      <Command
        aria-label="Command"
        className="modifier-mac shrink-0"
        size={13}
        strokeWidth={2.25}
      />
      <span className="modifier-ctrl">Ctrl</span>
    </>
  );
}
