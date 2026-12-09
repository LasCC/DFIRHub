import { AlertTriangle, RotateCw } from "lucide-react";

interface EngineStatusProps {
  progress: number;
  error?: string;
  onRetry: () => void;
}

/**
 * Shown in the output pane while the in-browser Python engine loads.
 * The editor stays usable, so people can paste or load a rule meanwhile.
 */
export function EngineStatus({ progress, error, onRetry }: EngineStatusProps) {
  const percent = Math.round(progress * 100);

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <AlertTriangle
          aria-hidden="true"
          className="h-5 w-5 text-destructive"
        />
        <div role="alert">
          <p className="font-medium text-foreground text-sm">
            The converter engine did not start
          </p>
          <p className="mt-1 max-w-sm text-muted-foreground text-xs">{error}</p>
        </div>
        <button
          className="panel-action focus-ring active:scale-[0.98]"
          onClick={onRetry}
          type="button"
        >
          <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="w-56">
        <p className="mb-2 text-foreground text-sm">
          Loading the converter engine…
        </p>
        <div
          aria-label="Converter engine loading"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={percent}
          className="h-1.5 overflow-hidden rounded-full bg-overlay/[0.06]"
          role="progressbar"
        >
          <div
            className="h-full origin-left bg-primary transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        </div>
        <p className="mt-1 text-muted-foreground text-xs tabular-nums">
          {percent}%
        </p>
      </div>
      <p className="max-w-xs text-muted-foreground text-xs">
        pySigma runs in your browser, so your rule stays on your device. You can
        edit the rule while it loads.
      </p>
    </div>
  );
}
