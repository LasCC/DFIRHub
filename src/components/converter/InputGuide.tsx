import { ArrowUpRight, FileCode2, Search, WandSparkles } from "lucide-react";

import type { RuleInputKind } from "@/lib/sigma/input-kind";

import { ConversionFlow } from "./ConversionFlow";

interface InputGuideProps {
  input: Exclude<RuleInputKind, { kind: "sigma" }>;
  target?: string;
  onSearchSigma: () => void;
  onLoadExample: () => void;
  onReplaceRule: (rule: string) => void;
}

function guide(input: InputGuideProps["input"]) {
  switch (input.kind) {
    case "empty": {
      return [
        "Start with a Sigma rule",
        "Paste YAML or drop a .yml file into the editor to see your query here.",
      ];
    }
    case "query": {
      return [
        `${input.language} query detected`,
        "Start from the original Sigma YAML. You can also search SigmaHQ for a rule that covers the same activity.",
      ];
    }
    case "rule": {
      return [
        `${input.format} detected`,
        "This converter reads Sigma YAML. Search SigmaHQ for a matching detection or try an example.",
      ];
    }
    case "indentation": {
      return [
        "This rule lost its indentation",
        input.repaired
          ? "The fields under logsource and detection need leading spaces. Restore them and review the edited rule."
          : "Copy the original YAML from the raw file to preserve the spaces under logsource and detection.",
      ];
    }
    case "unknown": {
      return [
        "Check the rule format",
        "A Sigma rule needs a logsource and a detection section. Load an example to see the YAML structure.",
      ];
    }
  }
}

export function InputGuide({
  input,
  target,
  onSearchSigma,
  onLoadExample,
  onReplaceRule,
}: InputGuideProps) {
  const [title, detail] = guide(input);
  const repaired = input.kind === "indentation" && input.repaired;
  const empty = input.kind === "empty";
  return (
    <div className="converter-state" data-tone={empty ? "idle" : "warning"}>
      <ConversionFlow target={target} state={empty ? "idle" : "error"} />
      <output>{title}</output>
      <p>{detail}</p>
      <div className="converter-state-actions">
        {repaired ? (
          <button
            className="panel-action panel-action-primary focus-ring"
            onClick={() => onReplaceRule(repaired)}
            type="button"
          >
            <WandSparkles aria-hidden="true" size={15} /> Fix indentation
          </button>
        ) : (
          <>
            <button
              className="panel-action panel-action-primary focus-ring"
              onClick={onSearchSigma}
              type="button"
            >
              <Search aria-hidden="true" size={15} /> Search SigmaHQ
            </button>
            <button
              className="panel-action focus-ring"
              onClick={onLoadExample}
              type="button"
            >
              <FileCode2 aria-hidden="true" size={15} /> Try an example
            </button>
          </>
        )}
      </div>
      <a
        href="https://sigmahq.io/docs/basics/rules.html"
        rel="noopener noreferrer"
        target="_blank"
      >
        Sigma rule format <ArrowUpRight aria-hidden="true" size={13} />
      </a>
    </div>
  );
}
