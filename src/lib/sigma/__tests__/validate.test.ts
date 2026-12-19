import { describe, expect, it } from "vitest";

import { parseRule } from "../parse-rule";
import { validateSigmaRule } from "../validate";

const rule = "title: T\nlogsource: {}\ndetection: {}";

describe("validateSigmaRule", () => {
  it.each(["[]", "- item", "text", "null"])(
    "rejects a second document that is not a mapping (%s)",
    (second) => {
      const parsed = parseRule(`${rule}\n---\n${second}`);
      expect(validateSigmaRule(parsed)).toMatchObject([
        { message: "Document must be a YAML mapping", severity: "error" },
      ]);
    }
  );

  it("accepts multiple mappings", () => {
    expect(validateSigmaRule(parseRule(`${rule}\n---\n${rule}`))).toEqual([]);
  });
});
