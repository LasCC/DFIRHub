import {
  AlertTriangle,
  ChevronDown,
  CircleCheck,
  LoaderCircle,
} from "lucide-react";
import { useState } from "react";

import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { LocatedRuleCheck } from "@/lib/sigma/rule-checks";

import { RuleChecks } from "./RuleChecks";

interface ConverterInspectorProps {
  checks: LocatedRuleCheck[] | null;
  isChecking: boolean;
  engineState: "loading" | "ready" | "failed";
  onRetryChecks?: () => void;
  onRevealLine: (line: number) => void;
  rule: ParsedRule;
}

function checkStatus(
  checks: LocatedRuleCheck[] | null,
  isChecking: boolean,
  engineState: ConverterInspectorProps["engineState"],
  canRetry: boolean
) {
  if (engineState === "failed" || canRetry) {
    return {
      Icon: AlertTriangle,
      label: "Unavailable",
      spin: false,
      tone: "text-destructive",
    };
  }
  if (engineState === "loading") {
    return {
      Icon: LoaderCircle,
      label: "Engine starting",
      spin: true,
      tone: "text-muted-foreground",
    };
  }
  if (isChecking && !checks) {
    return {
      Icon: LoaderCircle,
      label: "Checking",
      spin: true,
      tone: "text-muted-foreground",
    };
  }
  if (!checks) {
    return {
      Icon: null,
      label: "No rule",
      spin: false,
      tone: "text-muted-foreground",
    };
  }
  if (checks.length === 0) {
    return {
      Icon: CircleCheck,
      label: "No issues",
      spin: false,
      tone: "text-[var(--converter)]",
    };
  }

  const count = checks.length;
  const hasError = checks.some((check) => check.severity === "error");
  const hasHigh = checks.some((check) => check.severity === "high");
  return {
    Icon: AlertTriangle,
    label: `${count} ${count === 1 ? "issue" : "issues"}`,
    spin: false,
    tone: hasError
      ? "text-red-700 dark:text-red-400"
      : hasHigh
        ? "text-orange-700 dark:text-orange-400"
        : "text-amber-700 dark:text-amber-400",
  };
}

export const ConverterInspector = ({
  checks,
  isChecking,
  engineState,
  onRetryChecks,
  onRevealLine,
  rule,
}: ConverterInspectorProps) => {
  const [open, setOpen] = useState(false);
  const lineCount = rule.text.split("\n").length;
  const status = checkStatus(
    checks,
    isChecking,
    engineState,
    Boolean(onRetryChecks)
  );
  const StatusIcon = status.Icon;

  return (
    <div className="converter-checks">
      <div className="converter-footer justify-between">
        <button
          aria-controls="converter-inspector-body"
          aria-expanded={open}
          className={`focus-ring flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors hover:bg-overlay/[0.05] ${
            open ? "bg-overlay/[0.05]" : ""
          }`}
          onClick={() => setOpen((prev) => !prev)}
          type="button"
        >
          <span className="font-medium text-foreground">Rule checks</span>
          <span aria-hidden="true" className="text-muted-foreground/60">
            ·
          </span>
          {StatusIcon && (
            <StatusIcon
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${status.tone} ${status.spin ? "animate-spin" : ""}`}
            />
          )}
          <span className={status.tone}>{status.label}</span>
          <ChevronDown
            aria-hidden="true"
            className={`h-3 w-3 text-muted-foreground transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        <span className="pr-2 text-muted-foreground text-xs tabular-nums">
          YAML · {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>
      </div>
      {open && (
        <section
          aria-label="Rule check details"
          className="scrollbar-thin overflow-y-auto border-border border-t bg-background p-3"
          id="converter-inspector-body"
        >
          {(() => {
            if (engineState !== "ready") {
              return (
                <p className="text-muted-foreground text-sm">
                  {engineState === "failed"
                    ? "Retry pySigma to check the rule."
                    : "Checks start when pySigma is ready."}
                </p>
              );
            }
            if (isChecking) {
              return (
                <p className="text-muted-foreground text-sm">Checking rule…</p>
              );
            }
            if (onRetryChecks) {
              return (
                <div className="flex items-center gap-2">
                  <p className="text-muted-foreground text-sm">
                    Could not check the rule.
                  </p>
                  <button
                    className="panel-action focus-ring shrink-0"
                    onClick={onRetryChecks}
                    type="button"
                  >
                    Retry checks
                  </button>
                </div>
              );
            }
            if (!checks) {
              return (
                <p className="text-muted-foreground text-sm">
                  Paste a rule to check it.
                </p>
              );
            }
            if (checks.length === 0) {
              return (
                <p className="flex items-center gap-2 text-muted-foreground text-sm">
                  <CircleCheck
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-[var(--converter)]"
                  />
                  No issues found.
                </p>
              );
            }
            return <RuleChecks checks={checks} onRevealLine={onRevealLine} />;
          })()}
        </section>
      )}
    </div>
  );
};
