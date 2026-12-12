import { ArrowDown, ArrowUp, Check, Copy, CornerDownLeft } from "lucide-react";

import { useIsMac } from "@/hooks/useIsMac";
import { cn } from "@/lib/utils";

interface SearchFooterProps {
  copied?: boolean;
  onCopy?: () => void;
  primaryActionLabel: string;
}

export const SearchFooter = ({
  copied,
  onCopy,
  primaryActionLabel,
}: SearchFooterProps) => {
  const isMac = useIsMac();
  return (
    <div
      className={cn(
        "shrink-0 flex-wrap items-center gap-x-5 gap-y-2 border-border border-t bg-background/60 px-5 py-3 text-[13px] text-muted-foreground sm:flex",
        onCopy ? "flex" : "hidden"
      )}
    >
      <span className="hidden items-center gap-1 sm:flex">
        <kbd className="kbd">
          <ArrowUp aria-label="Up" className="size-3" />
        </kbd>
        <kbd className="kbd">
          <ArrowDown aria-label="Down" className="size-3" />
        </kbd>
        <span className="ml-1">Navigate</span>
      </span>
      {primaryActionLabel && (
        <span className="hidden items-center gap-2 sm:flex">
          <kbd className="kbd">
            <CornerDownLeft aria-label="Enter" className="size-3" />
          </kbd>
          {primaryActionLabel}
        </span>
      )}
      {onCopy && (
        <button
          aria-keyshortcuts="Control+C Meta+C"
          className="focus-ring flex items-center gap-1 rounded-sm text-console-accent hover:underline max-sm:mx-auto max-sm:min-h-7 sm:ml-auto"
          onClick={onCopy}
          onMouseDown={(event) => event.preventDefault()}
          type="button"
        >
          <kbd aria-hidden="true" className="kbd max-sm:hidden!">
            {isMac ? "⌘" : "Ctrl"}
          </kbd>
          <kbd aria-hidden="true" className="kbd max-sm:hidden!">
            C
          </kbd>
          {copied ? (
            <Check aria-hidden="true" className="size-4 sm:hidden" />
          ) : (
            <Copy aria-hidden="true" className="size-4 sm:hidden" />
          )}
          <span className="ml-1">
            {copied ? "Copied" : "Copy KAPE command"}
          </span>
        </button>
      )}
    </div>
  );
};
