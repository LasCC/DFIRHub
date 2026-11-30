import {
  ArrowDown,
  ArrowUp,
  Command,
  CornerDownLeft,
  Keyboard,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useModalDialog } from "../../hooks/useModalDialog";
import { NAV_SHORTCUTS } from "../../lib/navigation";

interface ShortcutGroup {
  title: string;
  shortcuts: {
    keys: string[];
    description: string;
  }[];
}

// Map keyboard glyphs to their lucide icon equivalents.
const keyIcons: Record<string, LucideIcon> = {
  "↑": ArrowUp,
  "↓": ArrowDown,
  "↵": CornerDownLeft,
  "⌘": Command,
};

const shortcutGroups: ShortcutGroup[] = [
  {
    shortcuts: NAV_SHORTCUTS.map((shortcut) => ({
      description: shortcut.description,
      keys: shortcut.keys,
    })),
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

const KeyboardShortcutsDialog = ({ onClose }: { onClose: () => void }) => {
  const dialogRef = useModalDialog(onClose);

  return (
    <dialog
      aria-labelledby="keyboard-shortcuts-title"
      className="w-[calc(100%-2rem)] max-w-lg animate-scale-in border border-border bg-card p-0 text-foreground shadow-2xl backdrop:animate-in backdrop:bg-background/80"
      closedby="any"
      ref={dialogRef}
      style={{ animationDuration: "200ms" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-border border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-2 text-primary">
            <Keyboard aria-hidden="true" className="h-4 w-4" />
          </div>
          <h1 className="font-medium text-sm" id="keyboard-shortcuts-title">
            Keyboard Shortcuts
          </h1>
        </div>
        <button
          aria-label="Close keyboard shortcuts"
          className="focus-ring rounded-sm p-2 text-muted-foreground transition-colors hover:bg-secondary/50 hover:text-foreground"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="scrollbar-thin fade-y max-h-[60vh] overflow-y-auto p-5">
        <div className="grid gap-6">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h2 className="mb-3 font-medium text-muted-foreground text-xs">
                {group.title}
              </h2>
              <div className="space-y-2">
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
                                +
                              </span>
                            )}
                            <kbd className="kbd flex min-w-[24px] items-center justify-center text-center">
                              {KeyIcon ? (
                                <KeyIcon
                                  aria-hidden="true"
                                  className="h-3 w-3"
                                />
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

      {/* Footer */}
      <div className="border-border border-t bg-secondary/20 px-5 py-3">
        <p className="text-center text-muted-foreground text-xs">
          Press <kbd className="kbd kbd-compact">?</kbd> to toggle this help
        </p>
      </div>
    </dialog>
  );
};

export function KeyboardShortcuts() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const toggleOnQuestionMark = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping =
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.isContentEditable;

      if (e.key === "?" && e.shiftKey && !isTyping) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", toggleOnQuestionMark);
    return () => document.removeEventListener("keydown", toggleOnQuestionMark);
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  if (!isOpen) {
    return null;
  }

  return <KeyboardShortcutsDialog onClose={close} />;
}
