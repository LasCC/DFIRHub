import { AlertTriangle, RotateCw } from "lucide-react";

interface EngineStatusProps {
  progress: number;
  stage: string;
  targetName: string;
  error?: string;
  onRetry: () => void;
}

/**
 * Shown in the output pane while the in-browser Python engine loads.
 * The editor stays usable, so people can paste or load a rule meanwhile.
 */
export const EngineStatus = ({
  progress,
  stage,
  targetName,
  error,
  onRetry,
}: EngineStatusProps) => {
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
    <div className="flex h-full flex-col">
      <div className="converter-pane-heading">
        <h2>{targetName}</h2>
      </div>
      <div className="px-5 py-5">
        <output className="mb-3 block text-foreground text-sm">{stage}…</output>
        <progress
          aria-label="Converter engine loading"
          className="block h-1 w-full max-w-xs overflow-hidden rounded-full accent-primary"
          value={progress}
        />
        <p className="mt-3 text-muted-foreground text-sm">
          You can edit or import a rule while the converter starts.
        </p>
      </div>
    </div>
  );
};
