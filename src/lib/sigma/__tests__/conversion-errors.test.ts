import { describe, expect, it } from "vitest";

import { explainConversionError } from "../conversion-errors";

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
