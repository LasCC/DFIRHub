import { AlertTriangle, Braces, CodeXml, Layers } from "lucide-react";

import { TargetIcon } from "./TargetIcon";

interface FlowProps {
  target?: string;
  state: "idle" | "active" | "error";
}

// The same two files fan out at rest and separate into a path while processing.
export function ConversionFlow({ target, state }: FlowProps) {
  return (
    <div
      className="conversion-flow grain-light"
      data-state={state}
      aria-hidden="true"
    >
      <div className="conversion-route">
        <span />
        <span />
      </div>
      <div className="flow-sheet flow-source">
        <Braces size={23} />
        <i />
        <i />
        <i />
      </div>
      <div className="flow-engine">
        {state === "error" ? (
          <AlertTriangle size={32} />
        ) : (
          <img alt="" src="/sources/converter.svg" width={84} height={84} />
        )}
      </div>
      <div className="flow-sheet flow-destination">
        {state === "error" ? (
          <CodeXml size={24} />
        ) : target ? (
          <TargetIcon id={target} />
        ) : (
          <Layers size={23} />
        )}
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

export function Converting({
  name,
  target,
}: {
  name: string;
  target?: string;
}) {
  return (
    <div className="converter-state converter-pending">
      <ConversionFlow state="active" target={target} />
      <output className="converter-converting">Converting {name}…</output>
    </div>
  );
}
