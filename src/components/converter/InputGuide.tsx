import { ArrowRight, FileCode2, Search, WandSparkles } from "lucide-react";

import type { RuleInputKind } from "@/lib/sigma/input-kind";

interface InputGuideProps {
  input: Exclude<RuleInputKind, { kind: "sigma" }>;
  targetName: string;
  onSearchSigma: () => void;
  onLoadExample: () => void;
  onReplaceRule: (rule: string) => void;
}

const STARTS_WITH_VOWEL = /^[aeiou]/iu;
const SIGMA_DOCS_URL = "https://sigmahq.io/docs/basics/rules.html";

function heading(input: InputGuideProps["input"]): string {
  if (input.kind === "indentation") {
    return "This Sigma rule lost its indentation";
  }
  if (input.kind === "query") {
    return `This looks like a ${input.language} query, not a Sigma rule`;
  }
  if (input.kind === "rule") {
    const article = STARTS_WITH_VOWEL.test(input.format) ? "an" : "a";
    return `This looks like ${article} ${input.format}, not a Sigma rule`;
  }
  if (input.kind === "unknown") {
    return "This is not a Sigma rule";
  }
  return "Paste a Sigma rule to start";
}

interface IndentationGuideProps {
  input: Extract<RuleInputKind, { kind: "indentation" }>;
  onReplaceRule: (rule: string) => void;
}

/**
 * Shown when a pasted rule lost its leading spaces, so "logsource" and
 * "detection" are empty. Offers the repaired rule when the repair is safe.
 */
function IndentationGuide({ input, onReplaceRule }: IndentationGuideProps) {
  const { repaired } = input;
  return (
    <div className="flex h-full flex-col justify-center gap-4 p-6 sm:p-8">
      <div>
        <output className="block font-medium text-foreground text-sm">
          {heading(input)}
        </output>
        <p className="mt-1.5 max-w-md text-muted-foreground text-sm leading-relaxed">
          YAML uses leading spaces to put <code>category</code> under{" "}
          <code>logsource</code> and the selections under <code>detection</code>
          . The spaces were lost when the rule was copied, often from a web page
          or chat.
          {repaired
            ? " The converter can put them back from the Sigma rule structure."
            : " Copy the rule again from its source file, or from the raw view on GitHub."}
        </p>
      </div>

      {repaired && (
        <div className="flex flex-wrap gap-2">
          <button
            className="panel-action panel-action-primary focus-ring active:scale-[0.98]"
            onClick={() => onReplaceRule(repaired)}
            type="button"
          >
            <WandSparkles aria-hidden="true" className="h-3.5 w-3.5" />
            Fix indentation
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Explains what the converter takes as input when the editor holds
 * something else, such as a KQL or SPL query.
 */
export function InputGuide({
  input,
  targetName,
  onSearchSigma,
  onLoadExample,
  onReplaceRule,
}: InputGuideProps) {
  if (input.kind === "indentation") {
    return <IndentationGuide input={input} onReplaceRule={onReplaceRule} />;
  }
  return (
    <div className="flex h-full flex-col justify-center gap-4 p-6 sm:p-8">
      <div>
        <output className="block font-medium text-foreground text-sm">
          {heading(input)}
        </output>
        <p className="mt-1.5 max-w-md text-muted-foreground text-sm leading-relaxed">
          This tool reads a Sigma detection rule (YAML) and writes the{" "}
          {targetName} query for it.
          {input.kind === "query" &&
            " It does not translate from one query language to another."}
          {input.kind === "rule" &&
            " It does not read other rule formats. Search SigmaHQ for a Sigma rule that covers the same threat."}
        </p>
      </div>

      <div
        aria-label="How the converter works"
        className="flex flex-wrap items-center gap-2 text-xs"
      >
        <span className="rounded-md border border-overlay/[0.08] bg-overlay/[0.03] px-2 py-1 font-mono text-foreground">
          Sigma rule (.yml)
        </span>
        <ArrowRight
          aria-hidden="true"
          className="h-3.5 w-3.5 text-muted-foreground"
        />
        <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-primary">
          {targetName} query
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="panel-action panel-action-primary focus-ring active:scale-[0.98]"
          onClick={onSearchSigma}
          type="button"
        >
          <Search aria-hidden="true" className="h-3.5 w-3.5" />
          Find a rule on SigmaHQ
        </button>
        <button
          className="panel-action focus-ring active:scale-[0.98]"
          onClick={onLoadExample}
          type="button"
        >
          <FileCode2 aria-hidden="true" className="h-3.5 w-3.5" />
          Load an example rule
        </button>
      </div>

      <p className="text-muted-foreground text-xs">
        New to Sigma?{" "}
        <a
          className="text-foreground underline decoration-overlay/30 underline-offset-2 hover:decoration-foreground"
          href={SIGMA_DOCS_URL}
          rel="noopener noreferrer"
          target="_blank"
        >
          Read the rule format
        </a>
        .
      </p>
    </div>
  );
}
