import {
  Check,
  Columns,
  Ellipsis,
  FileDown,
  Link,
  Settings2,
  Zap,
} from "lucide-react";

import { usePopoverMenu } from "@/hooks/usePopoverMenu";

interface MoreActionsMenuProps {
  canShare: boolean;
  canExport: boolean;
  shareCopied: boolean;
  showAdvanced: boolean;
  onShare: () => void;
  onExport: () => void;
  onToggleAdvanced: () => void;
  autoConvert?: boolean;
  multiMode?: boolean;
  onToggleAutoConvert?: () => void;
  onToggleMultiMode?: () => void;
  showModeToggles?: boolean;
}

const menuItemClasses =
  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-muted-foreground text-sm transition-colors hover:bg-overlay/[0.06] hover:text-foreground focus-visible:bg-overlay/[0.06] focus-visible:text-foreground focus-visible:outline-none disabled:opacity-40";

const invokerAttributes = (menuId: string) =>
  ({ command: "toggle-popover", commandfor: menuId }) as Record<string, string>;

const focusgroupAttributes = { focusgroup: "menu nomemory" } as Record<
  string,
  string
>;

export function MoreActionsMenu({
  canShare,
  canExport,
  shareCopied,
  showAdvanced,
  onShare,
  onExport,
  onToggleAdvanced,
  autoConvert = false,
  multiMode = false,
  onToggleAutoConvert,
  onToggleMultiMode,
  showModeToggles = false,
}: MoreActionsMenuProps) {
  const {
    groupRef,
    handleTriggerKeyDown,
    isOpen,
    menuId,
    menuRef,
    runAndClose,
    triggerRef,
  } = usePopoverMenu();
  const triggerId = `${menuId}-trigger`;

  return (
    <div className="flex items-center">
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="More actions"
        className="flex items-center justify-center rounded-lg border border-overlay/[0.08] bg-overlay/[0.03] p-2 text-muted-foreground transition-colors hover:border-overlay/[0.12] hover:text-foreground"
        id={triggerId}
        onKeyDown={handleTriggerKeyDown}
        ref={triggerRef}
        title="More actions"
        type="button"
        {...invokerAttributes(menuId)}
      >
        <Ellipsis aria-hidden="true" className="h-4 w-4" />
      </button>

      <div
        className="anchored-menu w-48 overflow-hidden rounded-lg border border-overlay/[0.08] bg-popover p-0 text-foreground shadow-xl shadow-black/40"
        id={menuId}
        popover="auto"
        ref={menuRef}
      >
        <div
          aria-labelledby={triggerId}
          className="p-1"
          ref={groupRef}
          {...focusgroupAttributes}
        >
          <button
            className={menuItemClasses}
            disabled={!canShare}
            onClick={() => runAndClose(onShare)}
            type="button"
          >
            {shareCopied ? (
              <Check aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
            ) : (
              <Link aria-hidden="true" className="h-3.5 w-3.5" />
            )}
            {shareCopied ? "Copied" : "Copy link"}
          </button>
          {canExport && (
            <button
              className={menuItemClasses}
              onClick={() => runAndClose(onExport)}
              type="button"
            >
              <FileDown aria-hidden="true" className="h-3.5 w-3.5" />
              Export ZIP
            </button>
          )}
          {showModeToggles && (
            <>
              <hr className="mx-2 my-1 border-overlay/[0.06]" />
              <button
                aria-checked={multiMode}
                className={menuItemClasses}
                onClick={() => runAndClose(() => onToggleMultiMode?.())}
                role="menuitemcheckbox"
                type="button"
              >
                <Columns aria-hidden="true" className="h-3.5 w-3.5" />
                Compare backends
                {multiMode && (
                  <Check
                    aria-hidden="true"
                    className="ml-auto h-3 w-3 text-primary"
                  />
                )}
              </button>
              <button
                aria-checked={autoConvert}
                className={menuItemClasses}
                onClick={() => runAndClose(() => onToggleAutoConvert?.())}
                role="menuitemcheckbox"
                type="button"
              >
                <Zap aria-hidden="true" className="h-3.5 w-3.5" />
                Auto-convert
                {autoConvert && (
                  <Check
                    aria-hidden="true"
                    className="ml-auto h-3 w-3 text-primary"
                  />
                )}
              </button>
            </>
          )}
          <hr className="mx-2 my-1 border-overlay/[0.06]" />
          <button
            aria-checked={showAdvanced}
            className={`${menuItemClasses} ${
              showAdvanced ? "!text-violet-700 dark:!text-violet-400" : ""
            }`}
            onClick={() => runAndClose(onToggleAdvanced)}
            role="menuitemcheckbox"
            type="button"
          >
            <Settings2 aria-hidden="true" className="h-3.5 w-3.5" />
            Advanced options
            {showAdvanced && (
              <Check
                aria-hidden="true"
                className="ml-auto h-3 w-3 text-violet-700 dark:text-violet-400"
              />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
