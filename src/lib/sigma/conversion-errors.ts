import { escapeRegExp } from "../escapeRegExp";
import type { ParsedRule } from "./parse-rule";

// pySigma error for a correlation rule whose referenced rule is not in the input.
const MISSING_REFERENCED_RULE =
  /^Rule '(?<reference>[^']+)' not found in rule collection$/u;

// pySigma error when a rule section such as a selection is empty (null).
const EMPTY_SECTION = /'NoneType' object is not (?:subscriptable|iterable)/u;

/**
 * Turns pySigma errors that users cannot act on into plain instructions.
 * Other errors pass through unchanged.
 */
export function explainConversionError(error: string): string {
  const missing = MISSING_REFERENCED_RULE.exec(error.trim());
  if (missing) {
    const reference = missing.groups?.reference ?? "";
    return `This correlation rule refers to the rule "${reference}", which is not in the editor. A correlation rule converts only together with the rules it lists. Paste each of those rules below it, separated by a line with ---, and give each one "name: ${reference}" or the matching id.`;
  }
  if (EMPTY_SECTION.test(error)) {
    return "A part of this rule is empty. Check that each selection under detection has at least one field, and that every line under logsource and detection is indented with spaces.";
  }
  return error;
}

const UNKNOWN_DETECTION =
  /Detection '(?<name>[^']+)' not defined in detections/u;
const UNSUPPORTED_FIELD =
  /Invalid SigmaDetectionItem field name encountered: (?<field>[^.\s]+(?:\.[\w-]+)*)\.|Invalid UDM field: Field (?<udm>\S+)/u;

export function conversionProblem(
  error: string,
  type: string | undefined,
  rule: ParsedRule
) {
  if (type === "BackendLoadError" || type === "WorkerError") {
    return { title: "Couldn’t load the target", message: error };
  }
  if (rule.error) {
    return {
      title: "Check the YAML",
      message: rule.error.reason,
      line: rule.error.line,
    };
  }
  const lines = rule.text.split("\n");
  const selection = UNKNOWN_DETECTION.exec(error)?.groups?.name;
  if (selection) {
    const line =
      lines.findIndex((value) => /^\s+condition\s*:/u.test(value)) + 1;
    return {
      title: "Check the condition",
      message: `The condition refers to “${selection}”, but no selection has that name. Use an existing selection or define it under detection.`,
      line,
    };
  }
  const fields = UNSUPPORTED_FIELD.exec(error)?.groups;
  const field = fields?.field ?? fields?.udm;
  if (field) {
    const pattern = new RegExp(
      `^\\s*[- ]*["']?${escapeRegExp(field)}["']?\\s*[|:]`,
      "u"
    );
    return {
      title: "Unsupported field",
      message: `“${field}” isn’t supported here. Try a different pipeline or target for this log source.`,
      line: lines.findIndex((value) => pattern.test(value)) + 1,
    };
  }
  if (
    type === "SigmaTransformationError" &&
    error.includes("Rule type not yet supported")
  ) {
    return {
      title: "Unsupported rule type",
      message: "Try a different pipeline or target for this log source.",
    };
  }
  return { title: "Couldn’t convert the rule", message: error };
}
