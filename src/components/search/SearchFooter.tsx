import { ArrowDown, ArrowUp, Check, Copy, CornerDownLeft } from "lucide-react";
import type { ReactNode } from "react";

import { useIsMac } from "@/hooks/useIsMac";
import { cn } from "@/lib/utils";

interface SearchFooterProps {
  copied?: boolean;
  onAction: () => void;
  onCopy?: () => void;
  primaryActionLabel: string;
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-overlay/[0.07] px-1 font-medium text-[11px]">
    {children}
  </kbd>
);

export const SearchFooter = ({
  copied,
  onAction,
  onCopy,
  primaryActionLabel,
}: SearchFooterProps) => {
  const isMac = useIsMac();
  return (
    <div
      className={cn(
        "shrink-0 items-center gap-2 border-overlay/10 border-t bg-overlay/[0.025] px-2 text-muted-foreground text-xs sm:flex sm:h-11",
        onCopy ? "flex" : "hidden"
      )}
    >
      <span className="mr-auto hidden items-center gap-1 pl-2 sm:flex">
        <Key>
          <ArrowUp aria-label="Up" className="size-3" />
        </Key>
        <Key>
          <ArrowDown aria-label="Down" className="size-3" />
        </Key>
        <span className="ml-1">Navigate</span>
      </span>
      {onCopy && (
        <button
          aria-keyshortcuts="Control+C Meta+C"
          className="focus-ring flex h-11 items-center gap-1 rounded-md px-2 text-sm hover:bg-overlay/5 hover:text-foreground max-sm:mx-auto max-sm:text-console-accent sm:h-8 sm:text-xs"
          onClick={onCopy}
          onMouseDown={(event) => event.preventDefault()}
          type="button"
        >
          {copied ? (
            <Check aria-hidden="true" className="size-4 text-console-accent" />
          ) : (
            <Copy aria-hidden="true" className="size-4 sm:hidden" />
          )}
          <span className="mr-1">
            {copied ? "Copied" : "Copy KAPE command"}
          </span>
          <span aria-hidden="true" className="hidden gap-1 sm:flex">
            <Key>{isMac ? "⌘" : "Ctrl"}</Key>
            <Key>C</Key>
          </span>
        </button>
      )}
      {onCopy && <span className="hidden h-4 w-px bg-overlay/10 sm:block" />}
      {primaryActionLabel && (
        <button
          className="focus-ring hidden h-8 items-center gap-2 rounded-md px-2 font-medium text-foreground hover:bg-overlay/5 sm:flex"
          onClick={onAction}
          onMouseDown={(event) => event.preventDefault()}
          type="button"
        >
          {primaryActionLabel}
          <Key>
            <CornerDownLeft aria-label="Enter" className="size-3" />
          </Key>
        </button>
      )}
    </div>
  );
};
