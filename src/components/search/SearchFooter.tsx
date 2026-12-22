import {
  ArrowDown,
  ArrowUp,
  Copy,
  CornerDownLeft,
  CopyCheck,
  CopyX,
  Link2,
} from "lucide-react";
import { useCallback, useEffect } from "react";
import type { ReactNode } from "react";

import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { useIsMac } from "@/hooks/useIsMac";
import { trackReferenceCopy } from "@/lib/analytics";
import { announce } from "@/lib/announce";
import { cn } from "@/lib/utils";

import { getReferenceCopy } from "./searchActions";
import type { SearchSummary } from "./searchResult";

interface SearchFooterProps {
  reference?: SearchSummary;
  onAction: () => void;
  onCopied?: () => void;
  primaryActionLabel: string;
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-overlay/[0.07] px-1 font-medium text-[11px]">
    {children}
  </kbd>
);

function CopyReference({
  reference,
  onCopied,
}: {
  reference: SearchSummary;
  onCopied?: () => void;
}) {
  const isMac = useIsMac();
  const { kind, label, value } = getReferenceCopy(reference);
  const [lastCopy, feedback] = useCopyFeedbackKeyed<{
    url: string;
    success: boolean;
  }>(1500);
  const result = lastCopy?.url === reference.url ? lastCopy : null;
  const Icon = result
    ? result.success
      ? CopyCheck
      : CopyX
    : kind === "link"
      ? Link2
      : Copy;

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      onCopied?.();
      trackReferenceCopy(kind);
      feedback({ url: reference.url, success: true });
      announce(`Copied ${label}`);
    } catch {
      feedback({ url: reference.url, success: false });
      announce(`Could not copy the ${label}`);
    }
  }, [value, onCopied, kind, feedback, reference.url, label]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const field = document.activeElement;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "c" ||
        ((field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement) &&
          field.selectionStart !== field.selectionEnd) ||
        window.getSelection()?.isCollapsed === false
      ) {
        return;
      }
      event.preventDefault();
      copy();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [copy]);

  return (
    <button
      aria-keyshortcuts="Control+C Meta+C"
      className="focus-ring flex h-11 items-center gap-1.5 rounded-md px-2 hover:bg-overlay/5 hover:text-foreground max-sm:mx-auto max-sm:text-console-accent sm:h-8"
      onClick={copy}
      onMouseDown={(event) => event.preventDefault()}
      title={value}
      type="button"
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {result ? (result.success ? "Copied" : "Copy failed") : `Copy ${label}`}
      <span aria-hidden="true" className="ml-1 hidden gap-1 sm:flex">
        <Key>{isMac ? "⌘" : "Ctrl"}</Key>
        <Key>C</Key>
      </span>
    </button>
  );
}

export const SearchFooter = ({
  reference,
  onAction,
  onCopied,
  primaryActionLabel,
}: SearchFooterProps) => (
  <div
    className={cn(
      "palette-footer shrink-0 items-center justify-center gap-2 border-overlay/10 border-t bg-sunken px-2 text-muted-foreground text-xs sm:flex sm:h-12",
      reference ? "flex" : "hidden"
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
    {reference && (
      <>
        <CopyReference reference={reference} onCopied={onCopied} />
        <span className="hidden h-4 w-px bg-overlay/10 sm:block" />
      </>
    )}
    {primaryActionLabel && (
      <button
        className="palette-primary focus-ring hidden h-8 items-center gap-2 rounded-md px-2 font-medium text-foreground sm:flex"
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
