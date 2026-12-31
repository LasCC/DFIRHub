import { ChevronLeft, ChevronRight, Eye, List } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { CommandList } from "@/components/ui/command";

interface CommandResultsProps {
  input: RefObject<HTMLInputElement | null>;
  previewOnTap?: boolean;
  busy: boolean;
  children: ReactNode;
  label: string;
  preview?: ReactNode;
  previewLabel: string;
  selection: string;
  values: string[];
  onSelect: (value: string) => void;
  heading: string;
  compactHeading?: string;
  tools?: ReactNode;
}

// On small screens the same inspector becomes a page within the dialog.
// Keep the list mounted so it retains its scroll position behind the preview.
export function CommandResults({
  input,
  previewOnTap,
  busy,
  children,
  label,
  preview,
  previewLabel,
  selection,
  values,
  onSelect,
  heading,
  compactHeading,
  tools,
}: CommandResultsProps) {
  const [reading, setReading] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const position = values.indexOf(selection);
  const inspect = Boolean(preview && reading);
  const Toggle = inspect ? List : Eye;
  useEffect(() => {
    const field = input.current;
    const showList = () => setReading(false);
    field?.addEventListener("focus", showList);
    return () => field?.removeEventListener("focus", showList);
  }, [input]);

  useLayoutEffect(() => {
    const view = panel.current;
    if (view && selection) {
      view.scrollTop = 0;
    }
  }, [selection]);

  // The selected row may have changed while the mobile preview hid the list.
  useLayoutEffect(() => {
    const results = list.current;
    if (!results || inspect) {
      return;
    }
    if (!selection) {
      results.scrollTop = 0;
      return;
    }
    const selected = results.querySelector('[aria-selected="true"]');
    const groupHeading = selected?.previousElementSibling;
    if (groupHeading?.classList.contains("command-group-heading")) {
      groupHeading.scrollIntoView({ block: "nearest" });
    }
    selected?.scrollIntoView({ block: "nearest" });
  }, [inspect, selection]);

  return (
    <div
      className="command-results"
      data-reading={inspect}
      data-split={Boolean(preview || busy)}
    >
      <div className="command-line">
        <span aria-live="polite" className="command-count">
          <span>{heading}</span>
          {compactHeading && <span aria-hidden="true">{compactHeading}</span>}
        </span>
        {tools}
        {preview && (
          <button
            type="button"
            ref={toggle}
            disabled={busy && !inspect}
            className="inspect-toggle focus-ring"
            aria-label={inspect ? "Back to results" : "Show preview"}
            onClick={() => setReading(!inspect)}
          >
            <Toggle size={15} aria-hidden="true" />
            {inspect ? "Results" : "Preview"}
          </button>
        )}
      </div>
      <div className="scroll-frame">
        <CommandList
          ref={list}
          aria-busy={busy}
          label={label}
          onClickCapture={(event) => {
            // A phone tap should give readers a chance to check the rule before replacing their editor.
            if (
              !previewOnTap ||
              !event.detail ||
              !toggle.current?.offsetWidth ||
              !(event.target instanceof Element)
            ) {
              return;
            }
            const value = event.target.closest<HTMLButtonElement>(
              '[role="option"]:enabled'
            )?.value;
            if (value && values.includes(value)) {
              event.stopPropagation();
              onSelect(value);
              setReading(true);
              toggle.current.focus({ preventScroll: true });
            }
          }}
        >
          {children}
        </CommandList>
      </div>
      {preview && (
        <section
          ref={panel}
          inert={busy}
          className="command-inspector scrollbar-thin focus-ring"
          aria-label={previewLabel}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll long previews.
          tabIndex={0}
        >
          {position !== -1 && values.length > 1 && (
            <div className="inspect-pages">
              <button
                type="button"
                aria-label="Previous result"
                onClick={() =>
                  onSelect(
                    values[(position + values.length - 1) % values.length]
                  )
                }
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {position + 1} of {values.length}
              </span>
              <button
                type="button"
                aria-label="Next result"
                onClick={() => onSelect(values[(position + 1) % values.length])}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          <div className="inspect-content" key={selection}>
            {preview}
          </div>
        </section>
      )}
    </div>
  );
}
