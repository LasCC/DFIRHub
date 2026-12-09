import { describe, expect, it } from "vitest";

import { detectRuleInput } from "../input-kind";
import { sigmaExamples } from "../sigma-examples";

const KQL_QUERY = `let lookback = 1d;
let canary = SigninLogs
| where TimeGenerated > ago(lookback)
| where UserPrincipalName matches regex @"(?i)^(zz|precheck)"
| project CanaryTime=TimeGenerated, IPAddress;
canary`;

describe("detectRuleInput", () => {
  it("accepts every bundled example rule", () => {
    for (const example of sigmaExamples) {
      expect(detectRuleInput(example.yaml)).toEqual({ kind: "sigma" });
    }
  });

  it("accepts a rule with a YAML syntax error", () => {
    const broken =
      "title: Broken\nlogsource:\n  product: windows\ndetection:\n  sel: [a\n";
    expect(detectRuleInput(broken)).toEqual({ kind: "sigma" });
  });

  it("accepts a correlation rule", () => {
    const correlation =
      "title: Many failures\ncorrelation:\n  type: event_count\n  rules: [a]\n  timespan: 5m\n";
    expect(detectRuleInput(correlation)).toEqual({ kind: "sigma" });
  });

  it("names the query language of pasted queries", () => {
    expect(detectRuleInput(KQL_QUERY)).toEqual({
      kind: "query",
      language: "KQL (Kusto)",
    });
    expect(
      detectRuleInput("index=wineventlog EventCode=4688 | stats count by host")
    ).toEqual({ kind: "query", language: "Splunk SPL" });
    expect(
      detectRuleInput(
        "#event_simpleName=ProcessRollup2 | groupBy([ComputerName])"
      )
    ).toEqual({ kind: "query", language: "CrowdStrike LogScale" });
    expect(detectRuleInput('process where process.name == "cmd.exe"')).toEqual({
      kind: "query",
      language: "Elastic EQL",
    });
    expect(detectRuleInput("SELECT * FROM events WHERE id = 1")).toEqual({
      kind: "query",
      language: "SQL",
    });
  });

  it("flags other text as unknown and blank text as empty", () => {
    expect(detectRuleInput("hello world")).toEqual({ kind: "unknown" });
    expect(detectRuleInput("name: pipeline\npriority: 10\n")).toEqual({
      kind: "unknown",
    });
    expect(detectRuleInput("  \n")).toEqual({ kind: "empty" });
  });
});
