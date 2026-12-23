import type { BackendConfig } from "./types";

// Backend IDs must match pySigma autodiscovery keys exactly.
// These are derived from backend class names by stripping "Backend" suffix,
// splitting on CamelCase, joining with "_", and lowercasing.
// Verified against detection.studio (github.com/northsh/detection.studio).

export const DEFAULT_BACKEND_ID = "splunk";

export const backends: BackendConfig[] = [
  // SIEM
  {
    id: "splunk",
    name: "Splunk",
    category: "siem",
    package: "pySigma-backend-splunk",
    runtime: "v2",
    extension: "spl",
    highlightLanguage: "splunk",
    correlationTypes: ["event_count", "value_count", "temporal"],
  },
  {
    id: "esql",
    name: "Elastic ES|QL",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    runtime: "v2",
    extension: "esql",
    highlightLanguage: "sql",
    correlationTypes: ["event_count", "value_count", "temporal"],
  },
  {
    id: "lucene",
    name: "Elastic Lucene",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    runtime: "v2",
    extension: "txt",
    highlightLanguage: "lucene",
  },
  {
    id: "eql",
    name: "Elastic EQL",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    runtime: "v2",
    extension: "eql",
    highlightLanguage: "python",
  },
  {
    id: "kusto",
    name: "KQL (Kusto)",
    category: "siem",
    package: "pySigma-backend-kusto",
    runtime: "v1",
    extension: "kql",
    highlightLanguage: "kusto",
  },
  {
    id: "opensearch_lucene",
    name: "OpenSearch Lucene",
    category: "siem",
    package: "pySigma-backend-opensearch",
    runtime: "v2",
    extension: "txt",
    highlightLanguage: "lucene",
  },
  {
    id: "open_search_ppl",
    name: "OpenSearch PPL",
    category: "siem",
    package: "pySigma-backend-opensearch",
    runtime: "v2",
    extension: "ppl",
    highlightLanguage: "sql",
    correlationTypes: [
      "event_count",
      "value_count",
      "temporal",
      "temporal_ordered",
    ],
  },
  {
    id: "secops",
    name: "Google SecOps",
    category: "siem",
    package: "pySigma-backend-secops",
    runtime: "v1",
    extension: "yaral",
    highlightLanguage: "javascript",
  },
  {
    id: "sumologic_cse",
    name: "Sumo Logic CSE",
    category: "siem",
    package: "pySigma-backend-sumologic",
    runtime: "v1",
    extension: "json",
    highlightLanguage: "json",
  },
  // EDR
  {
    id: "log_scale",
    name: "CrowdStrike LogScale",
    category: "edr",
    package: "pySigma-backend-crowdstrike",
    runtime: "v2",
    extension: "txt",
    highlightLanguage: "kusto",
  },
  {
    id: "cortex_xdr",
    name: "Cortex XDR",
    category: "edr",
    package: "pySigma-backend-cortexxdr",
    runtime: "v1",
    extension: "xql",
    highlightLanguage: "sql",
  },
  {
    id: "carbon_black",
    name: "Carbon Black",
    category: "edr",
    package: "pySigma-backend-carbonblack",
    runtime: "v1",
    extension: "txt",
    highlightLanguage: "lucene",
  },
  {
    id: "sentinel_one_pq",
    name: "SentinelOne",
    category: "edr",
    package: "pySigma-backend-sentinelone-pq",
    runtime: "v1",
    extension: "txt",
    highlightLanguage: "sql",
  },
];

const backendMap = new Map(backends.map((b) => [b.id, b]));

export function getBackend(id: string): BackendConfig | undefined {
  return backendMap.get(id);
}

export function toAvailableBackendId(id: string): string {
  return backendMap.has(id) ? id : DEFAULT_BACKEND_ID;
}

export function getBackendsByCategory(
  category: BackendConfig["category"]
): BackendConfig[] {
  return backends.filter((b) => b.category === category);
}

export function queryFileName(backendId: string): string {
  return `query-${backendId}.${getBackend(backendId)?.extension ?? "txt"}`;
}
