import { ArrowDown, ArrowUp, CornerDownLeft, Keyboard, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { NAV_SHORTCUTS } from "../../lib/navigation";
import { ShortcutModifier } from "../ui/ShortcutModifier";

interface ShortcutGroup {
  title: string;
  shortcuts: {
    keys: string[];
    description: string;
  }[];
}

const keyIcons: Record<string, LucideIcon> = {
  "↑": ArrowUp,
  "↓": ArrowDown,
  "↵": CornerDownLeft,
};

const shortcutGroups: ShortcutGroup[] = [
  {
    shortcuts: NAV_SHORTCUTS,
    title: "Navigation",
  },
  {
    shortcuts: [
      { description: "Focus search input", keys: ["/"] },
      { description: "Open search dialog", keys: ["⌘", "K"] },
      { description: "Navigate results", keys: ["↑", "↓"] },
      { description: "Select result", keys: ["↵"] },
      { description: "Close search", keys: ["Esc"] },
    ],
    title: "Search",
  },
  {
    shortcuts: [
      { description: "Move down in list", keys: ["j"] },
      { description: "Move up in list", keys: ["k"] },
      { description: "Preview dashboard row", keys: ["→"] },
      { description: "Close preview", keys: ["←"] },
    ],
    title: "Lists",
  },
  {
    shortcuts: [
      { description: "Show this help", keys: ["?"] },
      { description: "Close modals / blur", keys: ["Esc"] },
    ],
    title: "General",
  },
];

const help = { command: "show-modal", commandfor: "keyboard-shortcuts" };

function KeyboardShortcutsDialog() {
  return (
    <dialog
      aria-labelledby="keyboard-shortcuts-title"
      className="w-[calc(100%-2rem)] max-w-xl rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-background/80"
      closedby="any"
      id={help.commandfor}
    >
      <div className="flex items-center justify-between border-border border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Keyboard aria-hidden="true" className="h-4 w-4" />
          </div>
          <h2 className="font-medium text-sm" id="keyboard-shortcuts-title">
            Keyboard Shortcuts
          </h2>
        </div>
        <form method="dialog">
          <button
            aria-label="Close keyboard shortcuts"
            className="focus-ring rounded-sm p-2 text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
            type="submit"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </form>
      </div>

      <div className="scrollbar-thin fade-y max-h-[60vh] overflow-y-auto p-5">
        <div className="grid gap-6 sm:grid-cols-2">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h2 className="mb-3 font-medium text-muted-foreground text-xs">
                {group.title}
              </h2>
              <div className="space-y-1">
                {group.shortcuts.map((shortcut, index) => (
                  <div
                    className="flex items-center justify-between py-1.5"
                    key={index}
                  >
                    <span className="text-muted-foreground text-sm">
                      {shortcut.description}
                    </span>
                    <div className="flex items-center gap-1">
                      {shortcut.keys.map((key, keyIndex) => {
                        const KeyIcon = keyIcons[key];
                        return (
                          <span
                            className="flex items-center gap-1"
                            key={keyIndex}
                          >
                            {keyIndex > 0 && (
                              <span className="text-muted-foreground text-xs">
                                {group.title === "Navigation"
                                  ? "then"
                                  : key === "↓"
                                    ? "or"
                                    : "+"}
                              </span>
                            )}
                            <kbd className="kbd flex min-w-[24px] items-center justify-center text-center">
                              {key === "⌘" ? (
                                <ShortcutModifier />
                              ) : KeyIcon ? (
                                <KeyIcon aria-label={key} className="h-3 w-3" />
                              ) : (
                                key
                              )}
                            </kbd>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border-border border-t bg-secondary/20 px-5 py-3">
        <p className="text-center text-muted-foreground text-xs">
          Press <kbd className="kbd kbd-compact">?</kbd> to toggle this help
        </p>
      </div>
    </dialog>
  );
}

export function KeyboardShortcuts({ showButton }: { showButton: boolean }) {
  return (
    <>
      {showButton && (
        <button
          type="button"
          className="chrome-action shortcut-action"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          {...help}
          aria-haspopup="dialog"
        >
          <Keyboard size={18} />
          <span>Shortcuts</span>
        </button>
      )}
      <KeyboardShortcutsDialog />
    </>
  );
}
