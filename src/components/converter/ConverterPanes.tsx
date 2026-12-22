import { GripVertical } from "lucide-react";
import { useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";

const INITIAL = 50;
const MIN_WIDTH = 38;
const MAX_WIDTH = 100 - MIN_WIDTH;
const STEP = 2;

function clamp(value: number) {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.round(value)));
}

export function ConverterPanes({
  input,
  output,
}: {
  input: ReactNode;
  output: ReactNode;
}) {
  const [split, setSplit] = useState(INITIAL);

  function drag(event: PointerEvent<HTMLDivElement>) {
    const handle = event.currentTarget;
    if (!handle.hasPointerCapture(event.pointerId)) {
      return;
    }
    const bounds = handle.parentElement?.getBoundingClientRect();
    if (bounds && bounds.width > handle.offsetWidth) {
      const x = event.clientX - bounds.left - handle.offsetWidth / 2;
      setSplit(clamp((100 * x) / (bounds.width - handle.offsetWidth)));
    }
  }

  function adjust(event: KeyboardEvent<HTMLDivElement>) {
    const positions: Record<string, number> = {
      ArrowLeft: split - STEP,
      ArrowRight: split + STEP,
      Enter: INITIAL,
      Home: MIN_WIDTH,
      End: MAX_WIDTH,
    };
    if (Object.hasOwn(positions, event.key)) {
      event.preventDefault();
      setSplit(clamp(positions[event.key]));
    }
  }

  return (
    <div
      className="converter-panes"
      style={
        {
          "--input-size": `${split}fr`,
          "--output-size": `${100 - split}fr`,
        } as CSSProperties
      }
    >
      {input}
      <div
        aria-controls="converter-input"
        aria-keyshortcuts="ArrowLeft ArrowRight Home End Enter"
        aria-labelledby="converter-heading"
        aria-orientation="vertical"
        aria-valuemax={MAX_WIDTH}
        aria-valuemin={MIN_WIDTH}
        aria-valuenow={split}
        aria-valuetext={`${split}% of the workspace`}
        className="converter-divider"
        onDoubleClick={() => setSplit(INITIAL)}
        onKeyDown={adjust}
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        }}
        onPointerMove={drag}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The interactive splitter contains a grip, unlike an hr.
        role="separator"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The window splitter responds to arrow keys.
        tabIndex={0}
        title="Drag or use the arrow keys to resize. Double-click or press Enter to reset."
      >
        <GripVertical aria-hidden="true" size={14} />
      </div>
      {output}
    </div>
  );
}
