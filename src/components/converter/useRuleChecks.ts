import { useEffect, useMemo, useState } from "react";

import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { LocatedRuleCheck } from "@/lib/sigma/rule-checks";
import { locateRuleChecks, toEditorDiagnostics } from "@/lib/sigma/rule-checks";
import type { SigmaConverter } from "@/lib/sigma/sigma-converter";

const RULE_CHECK_DEBOUNCE_MS = 600;

interface Validation {
  converter: SigmaConverter;
  rule: ParsedRule;
  checks: LocatedRuleCheck[] | null;
}

export function useRuleChecks(
  converter: SigmaConverter | null,
  rule: ParsedRule | null
) {
  const [validation, setValidation] = useState<Validation | null>(null);

  useEffect(() => {
    if (!converter || !rule) {
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const checks = await converter.validate(rule.text);
      if (active) {
        setValidation({
          converter,
          rule,
          checks: checks && locateRuleChecks(rule.text, checks),
        });
      }
    }, RULE_CHECK_DEBOUNCE_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [converter, rule]);

  const current =
    validation?.converter === converter && validation.rule === rule;
  const checks = current ? validation.checks : null;
  const engineDiagnostics = useMemo(
    () => checks && toEditorDiagnostics(checks),
    [checks]
  );
  return {
    checks,
    engineDiagnostics,
    isChecking: Boolean(converter && rule && !current),
  };
}
