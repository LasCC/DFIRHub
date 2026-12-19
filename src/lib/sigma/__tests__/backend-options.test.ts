import { describe, expect, it } from "vitest";

import { parseBackendOptions, readBackendOptions } from "../backend-options";

describe("backend options", () => {
  it("reads options saved by older versions", () => {
    const rows = readBackendOptions({ a: "yes", b: "" });
    expect(rows).toEqual([
      ["a", "yes"],
      ["b", ""],
    ]);
    expect(parseBackendOptions(rows).options).toEqual({ a: "yes", b: "" });
  });

  it("keeps both rows while the second key matches the first", () => {
    const rows = readBackendOptions([
      ["a", "yes"],
      ["a", "no"],
    ]);
    expect(parseBackendOptions(rows).error).toBeDefined();
    rows[1][0] = "ab";
    expect(parseBackendOptions(rows).options).toEqual({ a: "yes", ab: "no" });
  });

  it("keeps a value entered before its key and skips unused rows", () => {
    const rows = readBackendOptions([
      ["", "yes"],
      ["", ""],
    ]);
    expect(parseBackendOptions(rows).error).toBeDefined();
    rows[0][0] = "a";
    expect(parseBackendOptions(rows).options).toEqual({ a: "yes" });
  });

  it("does not pass duplicate keys after trimming whitespace", () => {
    const result = parseBackendOptions([
      ["a", "yes"],
      [" a ", "no"],
    ]);
    expect(result.error).toBeDefined();
    expect(result.options).toBeUndefined();
  });
});
