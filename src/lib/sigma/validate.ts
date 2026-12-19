import { isMapping } from "./parse-rule";
import type { ParsedRule } from "./parse-rule";

export interface SigmaDiagnostic {
  message: string;
  startLine: number; // 1-based
  startCol: number;
  endLine: number;
  endCol: number;
  severity: "error" | "warning" | "info";
}

const REQUIRED_FIELDS = ["title", "logsource", "detection"];
const RECOMMENDED_FIELDS = ["description", "status", "level"];
const VALID_STATUSES = [
  "stable",
  "test",
  "experimental",
  "deprecated",
  "unsupported",
];
const VALID_LEVELS = ["informational", "low", "medium", "high", "critical"];

const keyRegexCache = new Map<string, RegExp>();

function getKeyRegex(key: string): RegExp {
  let re = keyRegexCache.get(key);
  if (!re) {
    re = new RegExp(`^${key}\\s*:`, "u");
    keyRegexCache.set(key, re);
  }
  return re;
}

function findKeyLine(lines: string[], key: string): number {
  const regex = getKeyRegex(key);
  const idx = lines.findIndex((l) => regex.test(l));
  return idx === -1 ? 1 : idx + 1;
}

function diagnostic(
  message: string,
  severity: SigmaDiagnostic["severity"],
  line = 1,
  endCol = 1000
): SigmaDiagnostic {
  return {
    message,
    severity,
    startLine: line,
    startCol: 1,
    endLine: line,
    endCol,
  };
}

export function validateYamlSyntax({
  text,
  documents,
  error,
}: ParsedRule): SigmaDiagnostic[] {
  if (!text.trim()) {
    return [];
  }
  if (error) {
    return [
      diagnostic(`YAML parse error: ${error.reason}`, "error", error.line),
    ];
  }
  if (!documents?.length) {
    return [
      diagnostic(
        "YAML parse error: expected a document, but the input is empty",
        "error"
      ),
    ];
  }
  return documents.every(isMapping)
    ? []
    : [diagnostic("Document must be a YAML mapping", "error")];
}

export function validateSigmaRule(rule: ParsedRule): SigmaDiagnostic[] {
  const diagnostics = validateYamlSyntax(rule);
  if (!rule.text.trim() || diagnostics.length || rule.documents?.length !== 1) {
    return diagnostics;
  }

  const doc = rule.document ?? {};
  // 2. Required fields
  for (const field of REQUIRED_FIELDS) {
    if (!(field in doc)) {
      diagnostics.push(
        diagnostic(`Missing required field: '${field}'`, "error", 1, 1)
      );
    }
  }

  // 3. Recommended fields
  for (const field of RECOMMENDED_FIELDS) {
    if (!(field in doc)) {
      diagnostics.push(
        diagnostic(`Missing recommended field: '${field}'`, "warning", 1, 1)
      );
    }
  }

  // Split lines once for all findKeyLine calls
  const lines = rule.text.split("\n");

  // 4. detection must have 'condition'
  if (
    doc.detection &&
    typeof doc.detection === "object" &&
    !("condition" in doc.detection)
  ) {
    diagnostics.push(
      diagnostic(
        "Detection section missing 'condition' field",
        "error",
        findKeyLine(lines, "detection")
      )
    );
  }

  // 5. logsource validation
  if (doc.logsource && typeof doc.logsource === "object") {
    const logsource = doc.logsource as Record<string, unknown>;
    if (!(logsource.category || logsource.product || logsource.service)) {
      diagnostics.push(
        diagnostic(
          "Logsource should have at least one of: category, product, service",
          "warning",
          findKeyLine(lines, "logsource")
        )
      );
    }
  }

  // 6. Validate status enum
  // 7. Validate level enum
  for (const [field, values] of [
    ["status", VALID_STATUSES],
    ["level", VALID_LEVELS],
  ] as const) {
    const value = doc[field];
    if (value && typeof value === "string" && !values.includes(value)) {
      diagnostics.push(
        diagnostic(
          `Invalid ${field}: '${value}'. Expected: ${values.join(", ")}`,
          "warning",
          findKeyLine(lines, field)
        )
      );
    }
  }
  return diagnostics;
}
