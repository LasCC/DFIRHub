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
