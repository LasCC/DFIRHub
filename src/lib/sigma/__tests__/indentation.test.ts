import * as yaml from "js-yaml";
import { describe, expect, it } from "vitest";

import { cveExamples } from "../cve-examples";
import {
  hasLostIndentation,
  matchesGlob,
  repairIndentation,
} from "../indentation";
import { sigmaExamples } from "../sigma-examples";

// Pasted from a converter session: every line lost its leading spaces.
const FLAT_RULE = `title: IIS (w3wp.exe) abrindo vbc.exe ou shell (NemesIIS)
status: experimental
references:
- https://msrc.microsoft.com/update-guide/vulnerability/CVE-2026-142748
author: Rafael Freire
date: 2026/12/09
tags:
- attack.t1190
- attack.t1505.003
logsource:
category: process_creation
product: windows
detection:
sel_parent:
ParentImage|endswith: '\\w3wp.exe'
sel_child:
Image|endswith:
- '\\vbc.exe'
- '\\cmd.exe'
- '\\powershell.exe'
condition: sel_parent and sel_child
falsepositives:
- Unknown
level: high`;

const flatten = (rule: string) =>
  rule
    .split("\n")
    .map((line) => line.trimStart())
    .join("\n");

describe("hasLostIndentation", () => {
  it("flags a rule without indentation", () => {
    expect(hasLostIndentation(FLAT_RULE)).toBe(true);
  });

  it("flags a rule indented with tabs", () => {
    const tabbed =
      "title: T\nlogsource:\n\tproduct: windows\ndetection:\n\tsel:\n\t\tImage: a\n\tcondition: sel\n";
    expect(hasLostIndentation(tabbed)).toBe(true);
    expect(repairIndentation(tabbed)).toContain("  product: windows");
  });

  it("leaves bundled rules alone", () => {
    for (const { yaml: rule } of [...sigmaExamples, ...cveExamples]) {
      expect(hasLostIndentation(rule)).toBe(false);
    }
  });
});

describe("repairIndentation", () => {
  it("rebuilds the pasted rule", () => {
    const repaired = repairIndentation(FLAT_RULE);
    expect(repaired).not.toBeNull();
    expect(yaml.load(repaired ?? "")).toMatchObject({
      detection: {
        condition: "sel_parent and sel_child",
        sel_child: {
          "Image|endswith": ["\\vbc.exe", "\\cmd.exe", "\\powershell.exe"],
        },
        sel_parent: { "ParentImage|endswith": "\\w3wp.exe" },
      },
      logsource: { category: "process_creation", product: "windows" },
      tags: ["attack.t1190", "attack.t1505.003"],
    });
  });

  it("rebuilds every bundled rule after flattening", () => {
    for (const { title, yaml: rule } of [...sigmaExamples, ...cveExamples]) {
      const repaired = repairIndentation(flatten(rule));
      expect(repaired, title).not.toBeNull();
      expect(yaml.loadAll(repaired ?? ""), title).toEqual(yaml.loadAll(rule));
    }
  });
});

describe("matchesGlob", () => {
  it("matches condition wildcards", () => {
    expect(matchesGlob("sel_*", "sel_parent")).toBe(true);
    expect(matchesGlob("*_child", "sel_child")).toBe(true);
    expect(matchesGlob("a*b*c", "a_x_b_y_c")).toBe(true);
    expect(matchesGlob("sel", "sel_parent")).toBe(false);
    expect(matchesGlob("ab*ba", "aba")).toBe(false);
  });

  it("stays fast on many wildcards", () => {
    const start = performance.now();
    expect(matchesGlob(`${"a*".repeat(5000)}b`, "a".repeat(20_000))).toBe(
      false
    );
    expect(performance.now() - start).toBeLessThan(100);
  });
});
