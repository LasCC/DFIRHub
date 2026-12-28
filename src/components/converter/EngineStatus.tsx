import { RotateCw } from "lucide-react";

import { ConversionFlow } from "./ConversionFlow";

interface EngineStatusProps {
  converting: boolean;
  target?: string;
  progress: number;
  stage: string;
  version: string;
  error?: string;
  onRetry: () => void;
}

export function EngineStatus({
  converting,
  progress,
  target,
  stage,
  version,
  error,
  onRetry,
}: EngineStatusProps) {
  if (error) {
    return (
      <div className="converter-state" data-tone="danger">
        <ConversionFlow state="error" />
        <div role="alert">
          <h3>pySigma could not start</h3>
          <p>{error}</p>
        </div>
        <button
          className="panel-action focus-ring"
          onClick={onRetry}
          type="button"
        >
          <RotateCw aria-hidden="true" size={14} /> Retry
        </button>
      </div>
    );
  }
  return (
    <div className="converter-state" data-tone="loading">
      <ConversionFlow state="active" target={target} />
      <output>
        {converting ? "Converting rule…" : `Starting pySigma ${version}`}
      </output>
      <p>You can keep editing your rule.</p>
      <div className="converter-startup">
        <span aria-live="polite" className="converter-converting">
          {converting ? `pySigma ${version} ready` : stage}
        </span>
        <span>{Math.round(progress * 100)}%</span>
        <progress aria-label="pySigma startup" value={progress} />
      </div>
    </div>
  );
}
