import { hasLostIndentation, repairIndentation } from "./indentation";
import { isMapping, parseRule } from "./parse-rule";
import type { ParsedRule } from "./parse-rule";

/**
 * Tells a Sigma rule apart from text that the converter cannot use.
 * Users paste KQL, SPL and other queries here and expect a translation;
 * pySigma then fails with errors such as "'str' object has no attribute 'get'".
 */
export type RuleInputKind =
  | { kind: "empty" }
  | { kind: "sigma" }
  | { kind: "indentation"; repaired: string | null }
  | { kind: "query"; language: string }
  | { kind: "rule"; format: string }
  | { kind: "unknown" };

// Top-level keys that only a Sigma rule, correlation or filter document has.
const SIGMA_DOCUMENT_KEYS = ["detection", "correlation", "filter", "logsource"];
const SIGMA_KEY_LINE = /^(?:title|logsource|detection|correlation)\s*:/mu;

// Detection rules in other vendors' formats. People paste them from
// advisories next to the Sigma rule, so name the format instead of
// guessing a query language from the query inside them.
const RULE_FORMAT_SIGNATURES: { format: string; patterns: RegExp[] }[] = [
  {
    format: "Elastic detection rule (TOML)",
    patterns: [/^\s*\[rule\]\s*$/mu, /^\s*\[metadata\]\s*$/mu],
  },
  {
    format: "Microsoft Sentinel analytics rule",
    patterns: [/^queryFrequency\s*:/mu, /^triggerOperator\s*:/mu],
  },
  {
    format: "Splunk ESCU detection",
    patterns: [/^how_to_implement\s*:/mu, /^known_false_positives\s*:/mu],
  },
];

const QUERY_SIGNATURES: { language: string; patterns: RegExp[] }[] = [
  {
    language: "CrowdStrike LogScale",
    patterns: [/#event_simpleName\s*=/iu, /\|\s*groupBy\s*\(/iu],
  },
  {
    language: "KQL (Kusto)",
    patterns: [
      /^\s*let\s+\w+\s*=/mu,
      /\|\s*(?:where|project|extend|summarize|join|take|mv-expand|render|make-series)\b/iu,
      /\bago\s*\(\s*\d+[dhms]\s*\)/iu,
    ],
  },
  {
    language: "Splunk SPL",
    patterns: [
      /\b(?:index|sourcetype)\s*=\s*\S+/iu,
      /\|\s*(?:stats|eval|table|rex|tstats|timechart|dedup|search|inputlookup)\b/iu,
    ],
  },
  {
    language: "Elastic EQL",
    patterns: [
      /^\s*(?:process|file|network|registry|any|sequence)\s+(?:where|by)\b/imu,
    ],
  },
  {
    language: "SQL",
    patterns: [/^\s*select\s[\s\S]+\sfrom\s/iu],
  },
  {
    language: "YARA",
    patterns: [/^\s*(?:private\s+|global\s+)?rule\s+\w+[^{]*\{/mu],
  },
];

function hasSigmaDocument({ documents, text }: ParsedRule): boolean {
  if (!documents) {
    // Broken YAML that still reads like a rule: let the editor show the YAML error.
    return SIGMA_KEY_LINE.test(text);
  }
  return documents.some(
    (doc) => isMapping(doc) && SIGMA_DOCUMENT_KEYS.some((key) => key in doc)
  );
}

export function detectRuleInput(source: string | ParsedRule): RuleInputKind {
  const rule = parseRule(source);
  const input = rule.text;
  if (!input.trim()) {
    return { kind: "empty" };
  }
  if (hasLostIndentation(rule)) {
    return { kind: "indentation", repaired: repairIndentation(input) };
  }
  if (hasSigmaDocument(rule)) {
    return { kind: "sigma" };
  }
  for (const { format, patterns } of RULE_FORMAT_SIGNATURES) {
    if (patterns.some((pattern) => pattern.test(input))) {
      return { kind: "rule", format };
    }
  }
  for (const { language, patterns } of QUERY_SIGNATURES) {
    if (patterns.some((pattern) => pattern.test(input))) {
      return { kind: "query", language };
    }
  }
  return { kind: "unknown" };
}
