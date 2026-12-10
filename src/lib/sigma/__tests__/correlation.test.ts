import { describe, expect, it } from "vitest";

import { getBackend } from "../backends";
import { findCorrelationProblem, readCorrelations } from "../correlation";
import { cveExamples } from "../cve-examples";
import { detectRuleInput } from "../input-kind";
import { sigmaExamples } from "../sigma-examples";

const BASE_RULE = `title: Carrier read
name: carrier_read
logsource: {product: windows, service: security}
detection: {selection: {EventID: 4663}, condition: selection}
`;
const ORDERED = `title: Ordered
correlation:
  type: temporal_ordered
  rules: [carrier_read, codegen_write]
  group-by: [Computer]
  timespan: 10s
`;

function backend(id: string) {
  const config = getBackend(id);
  if (!config) {
    throw new Error(`Missing backend ${id}`);
  }
  return config;
}

describe("readCorrelations", () => {
  it("returns null for a plain rule", () => {
    expect(readCorrelations(BASE_RULE)).toBeNull();
  });

  it("lists the referenced rules that are not in the input", () => {
    expect(readCorrelations(`${BASE_RULE}---\n${ORDERED}`)).toEqual({
      missingRules: ["codegen_write"],
      types: ["temporal_ordered"],
    });
  });
});

describe("findCorrelationProblem", () => {
  it("asks for the missing rules first", () => {
    expect(findCorrelationProblem(ORDERED, backend("splunk"))).toContain(
      '"carrier_read", "codegen_write", which are not in the editor'
    );
  });

  it("names the targets that convert the correlation type", () => {
    const complete = `${BASE_RULE}---\n${BASE_RULE.replaceAll("carrier_read", "codegen_write")}---\n${ORDERED}`;
    const message = findCorrelationProblem(complete, backend("splunk"));
    expect(message).toContain("Splunk cannot convert temporal_ordered");
    expect(message).toContain("Choose OpenSearch PPL instead");
    expect(message).toContain("change the type to temporal");
    expect(findCorrelationProblem(complete, backend("lucene"))).toContain(
      "Elastic Lucene cannot convert correlation rules"
    );
    expect(
      findCorrelationProblem(complete, backend("open_search_ppl"))
    ).toBeNull();
  });

  it("lets the correlation example convert on the default target", () => {
    const example = sigmaExamples.find((e) => e.yaml.includes("correlation:"));
    expect(example).toBeDefined();
    expect(
      findCorrelationProblem(example?.yaml ?? "", backend("splunk"))
    ).toBeNull();
  });
});

describe("CVE examples", () => {
  it("each converts on the default target without a correlation problem", () => {
    expect(cveExamples.length).toBeGreaterThanOrEqual(5);
    for (const example of cveExamples) {
      expect(detectRuleInput(example.yaml).kind).toBe("sigma");
      expect(
        findCorrelationProblem(example.yaml, backend("splunk"))
      ).toBeNull();
    }
  });
});
