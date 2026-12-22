import { describe, expect, it } from "vitest";

import { buildSigmaIndex, RESULT_LIMIT } from "../sigma/sigma-search";
import type { SigmaRuleEntry } from "../sigma/types";

function rule(
  id: string,
  overrides: Partial<SigmaRuleEntry> = {}
): SigmaRuleEntry {
  return {
    id,
    title: "Authentication audit",
    description: "",
    status: "test",
    level: "medium",
    logsource: { product: "windows" },
    tags: [],
    date: "2025-01-01",
    author: "",
    filename: "",
    ...overrides,
  };
}

describe("SigmaHQ discovery", () => {
  it("distinguishes ATT&CK identifiers from similar numbers and includes children for parent IDs", () => {
    const parent = rule("parent", { tags: ["attack.t1059"] });
    const child = rule("child", { tags: ["attack.t1059.001"] });
    const other = rule("other", { tags: ["attack.t1053.001"] });
    const index = buildSigmaIndex([parent, child, other]);
    const all = { level: "", product: "" };
    expect(index.search("T1059.001", all).results).toEqual([child]);
    expect(index.search("attack.t1059", all).results).toEqual([parent, child]);
    expect(index.search("T1059.002", all).total).toBe(0);
  });
  it("applies both filters before truncating a ranked search", () => {
    const linux = rule("last", {
      logsource: { product: "linux" },
      level: "high",
    });
    const index = buildSigmaIndex([
      ...Array.from({ length: RESULT_LIMIT }, (_, i) => rule(String(i))),
      rule("high", { level: "high" }),
      linux,
    ]);
    const all = index.search("audit", { level: "", product: "" });
    expect(all.total).toBe(RESULT_LIMIT + 2);
    expect(all.results).toHaveLength(RESULT_LIMIT);
    expect(index.search("audit", { level: "high", product: "linux" })).toEqual({
      results: [linux],
      total: 1,
    });
    expect(
      index.search("audit", { level: "medium", product: "linux" }).total
    ).toBe(0);
    expect(index.levels).toEqual(["high", "medium"]);
    expect(index.products).toEqual(["linux", "windows"]);
    expect(index.search("LAST", { product: "", level: "" }).results).toEqual([
      linux,
    ]);
  });
  it("browses newest non-deprecated rules with no query, including product-independent rules", () => {
    const first = rule("recent", {
      date: "2026-01-01",
      logsource: { service: "auth" },
    });
    const older = rule("older");
    const index = buildSigmaIndex([
      older,
      rule("old", { status: "deprecated" }),
      first,
    ]);
    expect(index.search("", { level: "", product: "" }).results).toEqual([
      first,
      older,
    ]);
    expect(index.search("", { level: "", product: "windows" }).results).toEqual(
      [older]
    );
  });
});
