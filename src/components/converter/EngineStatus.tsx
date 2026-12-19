import { AlertTriangle, RotateCw } from "lucide-react";

import { ConverterIcon } from "@/components/ui/ConverterIcon";

interface EngineStatusProps {
  progress: number;
  stage: string;
  error?: string;
  onRetry: () => void;
}

export const EngineStatus = ({
  progress,
  stage,
  error,
  onRetry,
}: EngineStatusProps) => {
  if (error) {
    return (
      <div className="converter-engine">
        <AlertTriangle
          aria-hidden="true"
          size={24}
          className="mb-3 text-destructive"
        />
        <div role="alert">
          <p className="font-medium">pySigma could not start</p>
          <p className="mt-1.5 max-w-sm text-muted-foreground text-sm">
            {error}
          </p>
        </div>
        <button
          className="panel-action focus-ring mt-4 active:scale-[0.98]"
          onClick={onRetry}
          type="button"
        >
          <RotateCw aria-hidden="true" size={14} />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="converter-engine">
      <div className="converter-engine-mark" aria-hidden="true">
        <svg viewBox="0 0 72 72" fill="none" strokeWidth="2.5">
          <circle cx="36" cy="36" r="32" stroke="var(--border)" />
          <circle
            className="converter-engine-progress"
            cx="36"
            cy="36"
            r="32"
            stroke="currentColor"
            strokeLinecap="round"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
            transform="rotate(-90 36 36)"
          />
        </svg>
        <ConverterIcon className="converter-engine-logo w-8" />
      </div>
      <progress
        className="sr-only"
        aria-label="pySigma startup"
        value={progress}
      />
      <output className="font-medium text-lg tracking-tight">{stage}…</output>
      <p className="mt-1 text-balance text-muted-foreground text-sm">
        You can edit your rule while pySigma starts.
      </p>
    </div>
  );
};
