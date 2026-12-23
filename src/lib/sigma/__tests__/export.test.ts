import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { buildDownload } from "../export";
import { parseRule } from "../parse-rule";

describe("detection package download", () => {
  it("round-trips the rule, queries and notes as UTF-8 files", async () => {
    const rule = parseRule(`title: Test Rule
description: Detect an unusual process
author: Zoë
level: high
tags: [attack.t1059.001]`);
    const { blob, filename } = buildDownload(
      rule,
      new Map([
        ["splunk", "index=main"],
        ["kusto", "SecurityEvent"],
      ])
    );
    expect(filename).toBe("test-rule.zip");
    expect(blob.type).toBe("application/zip");
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const text = (path: string) => strFromU8(files[path]);
    expect(text("rule.yml")).toBe(rule.text);
    expect(text("query-splunk.spl")).toBe("index=main");
    expect(text("query-kusto.kql")).toBe("SecurityEvent");
    expect(text("test-cases.md")).toContain("Test Cases: Test Rule");
    const readme = text("README.md");
    for (const value of [
      "Test Rule",
      "Zoë",
      "Detect an unusual process",
      "T1059.001",
      "query-splunk.spl",
      "query-kusto.kql",
    ]) {
      expect(readme).toContain(value);
    }
  });

  it("preserves multi-document rules without a single title", async () => {
    const rule = parseRule("title: First\n---\ntitle: Second");
    const { blob, filename } = buildDownload(rule, new Map());
    expect(filename).toBe("sigma-rule.zip");
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(strFromU8(files["rule.yml"])).toBe(rule.text);
  });
});
