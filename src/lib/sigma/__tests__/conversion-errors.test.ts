import { describe, expect, it } from "vitest";

import {
  conversionProblem,
  explainConversionError,
} from "../conversion-errors";
import { parseRule } from "../parse-rule";

describe("conversionProblem", () => {
  const rule = parseRule(
    "title: Example\ndetection:\n  selection:\n    Image|endswith: editor\n  condition: missing"
  );
  it("finds the user's condition for an unknown selection", () => {
    const result = conversionProblem(
      "Detection 'missing' not defined in detections",
      "SigmaConditionError",
      rule
    );
    expect(result.line).toBe(5);
    expect(result.message).toContain("missing");
  });
  it("identifies a field even when it uses a modifier", () => {
    const result = conversionProblem(
      "Invalid SigmaDetectionItem field name encountered: Image. The supported fields are ...",
      "SigmaTransformationError",
      rule
    );
    expect(result.line).toBe(4);
  });
  it("keeps startup failures distinct from YAML diagnostics", () => {
    const result = conversionProblem(
      "Package unavailable",
      "BackendLoadError",
      parseRule("title: [test")
    );
    expect(result.message).toBe("Package unavailable");
    expect(result.line).toBeUndefined();
  });
});

describe("explainConversionError", () => {
  it("explains a correlation rule without its referenced rules", () => {
    const message = explainConversionError(
      "Rule 'nemesiis_winsxs_carrier_read_4663' not found in rule collection"
    );
    expect(message).toContain(
      'refers to the rule "nemesiis_winsxs_carrier_read_4663"'
    );
    expect(message).toContain("---");
  });

  it("keeps other errors unchanged", () => {
    expect(explainConversionError("Unknown backend: foo")).toBe(
      "Unknown backend: foo"
    );
  });
});
