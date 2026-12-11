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

  it("names other detection rule formats", () => {
    const elastic = `[metadata]
creation_date = "2026/12/09"
maturity = "production"

[rule]
author = ["Elastic"]
language = "esql"
query = '''
from logs-iis.access-* | where url.original like "*vbc*"
'''
`;
    expect(detectRuleInput(elastic)).toEqual({
      kind: "rule",
      format: "Elastic detection rule (TOML)",
    });
    const sentinel =
      "id: 1\nname: Test\nqueryFrequency: 1h\nquery: |\n  SigninLogs | where ResultType != 0\n";
    expect(detectRuleInput(sentinel)).toEqual({
      kind: "rule",
      format: "Microsoft Sentinel analytics rule",
    });
    const escu =
      "name: Test\nsearch: '| tstats count from datamodel=Endpoint'\nhow_to_implement: x\n";
    expect(detectRuleInput(escu)).toEqual({
      kind: "rule",
      format: "Splunk ESCU detection",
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
