import { AlertTriangle, CornerDownLeft, RotateCw } from "lucide-react";

import { conversionProblem } from "@/lib/sigma/conversion-errors";
import type { ConversionResult } from "@/lib/sigma/types";

import { ConversionFlow } from "./ConversionFlow";
import type { OutputContext } from "./OutputPanel";

export function ConversionProblem({
  result,
  context,
  compact,
}: {
  result: ConversionResult;
  context: OutputContext;
  compact: boolean;
}) {
  const { rule, onRevealLine, onRetry } = context;
  const { error = "", errorType } = result;
  const { title, message, line } = conversionProblem(error, errorType, rule);
  const retry = errorType === "BackendLoadError" || errorType === "WorkerError";
  const source = line && rule.text.split("\n")[line - 1]?.trim();

  return (
    <div className="converter-state converter-problem" data-tone="danger">
      {compact ? (
        <AlertTriangle size={17} aria-hidden="true" />
      ) : (
        <ConversionFlow state="error" />
      )}
      <div role="alert">
        <h3>{title}</h3>
        <p>{message}</p>
      </div>
      {line && source ? (
        <button
          type="button"
          className="problem-line focus-ring"
          aria-label={`Go to line ${line}`}
          onClick={() => onRevealLine(line)}
        >
          <span>Line {line}</span>
          <code>{source}</code>
          <CornerDownLeft size={15} aria-hidden="true" />
        </button>
      ) : null}
      {retry && (
        <button
          type="button"
          className="panel-action focus-ring"
          onClick={onRetry}
        >
          <RotateCw aria-hidden="true" size={14} /> Retry conversion
        </button>
      )}
      {message !== error && (
        <details className="problem-details">
          <summary>pySigma details</summary>
          <div>{error}</div>
        </details>
      )}
    </div>
  );
}
