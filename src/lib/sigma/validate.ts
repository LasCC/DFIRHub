import { escapeRegExp } from "../escapeRegExp";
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

export function findKeyLine(lines: string[], key: string): number {
  const pattern = new RegExp(`^${escapeRegExp(key)}\\s*:`, "u");
  const index = lines.findIndex((line) => pattern.test(line));
  return index === -1 ? 1 : index + 1;
}

export function diagnostic(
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
  for (const [fields, label, severity] of [
    [REQUIRED_FIELDS, "required", "error"],
    [RECOMMENDED_FIELDS, "recommended", "warning"],
  ] as const) {
    for (const field of fields) {
      if (!(field in doc)) {
        diagnostics.push(
          diagnostic(`Missing ${label} field: '${field}'`, severity, 1, 1)
        );
      }
    }
  }

  const lines = rule.text.split("\n");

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
