import { useEffect, useMemo, useState } from "react";

import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { LocatedRuleCheck } from "@/lib/sigma/rule-checks";
import { locateRuleChecks, toEditorDiagnostics } from "@/lib/sigma/rule-checks";
import type { SigmaConverter } from "@/lib/sigma/sigma-converter";
import type { SigmaRuntime } from "@/lib/sigma/worker/pyodide-packages";

const RULE_CHECK_DEBOUNCE_MS = 600;

interface Validation {
  converter: SigmaConverter;
  runtime: SigmaRuntime;
  rule: ParsedRule;
  checks: LocatedRuleCheck[] | null;
}

export function useRuleChecks(
  converter: SigmaConverter | null,
  rule: ParsedRule | null,
  runtime: SigmaRuntime
) {
  const [validation, setValidation] = useState<Validation | null>(null);
  const current =
    validation?.converter === converter &&
    validation.rule === rule &&
    validation.runtime === runtime;

  useEffect(() => {
    if (!converter || !rule || current) {
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const checks = await converter.validate(rule.text, runtime);
      if (active) {
        setValidation({
          converter,
          runtime,
          rule,
          checks: checks && locateRuleChecks(rule.text, checks),
        });
      }
    }, RULE_CHECK_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [converter, rule, current, runtime]);

  const checks = current ? validation.checks : null;
  const engineDiagnostics = useMemo(
    () => checks && toEditorDiagnostics(checks),
    [checks]
  );
  return {
    checks,
    engineDiagnostics,
    isChecking: Boolean(converter && rule && !current),
    retryChecks: current && !checks ? () => setValidation(null) : undefined,
  };
}
