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

import { ShortcutModifier } from "@/components/ui/ShortcutModifier";
import { useCopyFeedbackKeyed } from "@/hooks/useCopyFeedback";
import { trackReferenceCopy } from "@/lib/analytics";
import { announce } from "@/lib/announce";
import type { SearchSummary } from "@/lib/references";

import { getReferenceCopy } from "./searchActions";

interface SearchFooterProps {
  reference?: SearchSummary;
  ruleId?: string;
  onAction: () => void;
  onCopied?: () => void;
  primaryActionLabel: string;
  pending?: boolean;
}

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-overlay/[0.07] px-1 font-sans font-semibold text-xs leading-none">
    {children}
  </kbd>
);

function CopySelection({
  selection,
  onCopied,
  pending,
}: {
  pending: boolean;
  selection:
    | ReturnType<typeof getReferenceCopy>
    | { kind: "rule"; label: string; value: string };
  onCopied?: () => void;
}) {
  const { kind, label, value } = selection;
  const [lastCopy, feedback] = useCopyFeedbackKeyed<{
    value: string;
    success: boolean;
  }>(1500);
  const result = lastCopy?.value === value ? lastCopy : null;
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
      if (kind !== "rule") {
        trackReferenceCopy(kind);
      }
      feedback({ value, success: true });
      announce(`Copied ${label}`);
    } catch {
      feedback({ value, success: false });
      announce(`Could not copy the ${label}`);
    }
  }, [value, onCopied, kind, feedback, label]);

  useEffect(() => {
    if (pending) {
      return;
    }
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
  }, [copy, pending]);

  return (
    <button
      disabled={pending}
      aria-keyshortcuts="Control+C Meta+C"
      className="copy-reference focus-ring flex h-11 items-center gap-1.5 rounded-md px-2 hover:bg-overlay/5 hover:text-foreground max-sm:mx-auto max-sm:text-console-accent sm:h-8"
      onClick={copy}
      onMouseDown={(event) => event.preventDefault()}
      title={value}
      type="button"
    >
      <Icon aria-hidden="true" className="size-3.5" />
      <span className="min-w-[6.25em] text-left">
        {result ? (result.success ? "Copied" : "Copy failed") : `Copy ${label}`}
      </span>
      <span aria-hidden="true" className="ml-1 hidden gap-1 sm:flex">
        <Key>
          <ShortcutModifier />
        </Key>
        <Key>C</Key>
      </span>
    </button>
  );
}

export const SearchFooter = ({
  reference,
  ruleId,
  onAction,
  onCopied,
  primaryActionLabel,
  pending = false,
}: SearchFooterProps) => {
  const selection = reference
    ? getReferenceCopy(reference)
    : ruleId
      ? { kind: "rule" as const, label: "rule ID", value: ruleId }
      : undefined;
  return (
    <div className="palette-footer flex shrink-0 items-center justify-center border-overlay/10 border-t text-muted-foreground text-xs">
      <span className="mr-auto hidden items-center gap-1 pl-2 sm:flex">
        <Key>
          <ArrowUp aria-label="Up" className="size-3" />
        </Key>
        <Key>
          <ArrowDown aria-label="Down" className="size-3" />
        </Key>
        <span className="ml-1">Navigate</span>
      </span>
      {selection && (
        <>
          <CopySelection
            pending={pending}
            selection={selection}
            onCopied={onCopied}
          />
          <span className="hidden h-4 w-px bg-overlay/10 sm:block" />
        </>
      )}
      {primaryActionLabel && (
        <button
          className="palette-primary focus-ring inline-flex items-center gap-2 px-2"
          disabled={pending}
          onClick={onAction}
          onMouseDown={(event) => event.preventDefault()}
          type="button"
        >
          <span>{primaryActionLabel}</span>
          <Key>
            <CornerDownLeft aria-label="Enter" className="size-3" />
          </Key>
        </button>
      )}
    </div>
  );
};
