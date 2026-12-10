import type { BackendConfig } from "./types";

// Backend IDs must match pySigma autodiscovery keys exactly.
// These are derived from backend class names by stripping "Backend" suffix,
// splitting on CamelCase, joining with "_", and lowercasing.
// Verified against detection.studio (github.com/northsh/detection.studio).

export const DEFAULT_BACKEND_ID = "splunk";

const allBackends: BackendConfig[] = [
  // SIEM
  {
    id: "splunk",
    name: "Splunk",
    category: "siem",
    package: "pySigma-backend-splunk",
    backendClass: "SplunkBackend",
    language: "splunk",
    correlationTypes: ["event_count", "value_count", "temporal"],
    correlationMethods: ["stats"],
  },
  {
    id: "esql",
    name: "Elastic ES|QL",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    backendClass: "ESQLBackend",
    language: "esql",
    correlationTypes: ["event_count", "value_count", "temporal"],
    correlationMethods: ["stats"],
  },
  {
    id: "lucene",
    name: "Elastic Lucene",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    backendClass: "LuceneBackend",
    language: "lucene",
  },
  {
    id: "eql",
    name: "Elastic EQL",
    category: "siem",
    package: "pySigma-backend-elasticsearch",
    backendClass: "EqlBackend",
    language: "eql",
  },
  {
    id: "kusto",
    name: "KQL (Kusto)",
    category: "siem",
    package: "pySigma-backend-kusto",
    backendClass: "KustoBackend",
    language: "kql",
  },
  {
    id: "opensearch_lucene",
    name: "OpenSearch Lucene",
    category: "siem",
    package: "pySigma-backend-opensearch",
    backendClass: "OpensearchLuceneBackend",
    language: "lucene",
  },
  {
    id: "open_search_ppl",
    name: "OpenSearch PPL",
    category: "siem",
    package: "pySigma-backend-opensearch",
    backendClass: "OpenSearchPPLBackend",
    language: "ppl",
    correlationTypes: [
      "event_count",
      "value_count",
      "temporal",
      "temporal_ordered",
    ],
    correlationMethods: ["default"],
  },
  {
    id: "secops",
    name: "Google SecOps",
    category: "siem",
    package: "pySigma-backend-secops",
    backendClass: "SecOpsBackend",
    language: "yara-l",
  },
  {
    id: "sumologic_cse",
    name: "Sumo Logic CSE",
    category: "siem",
    package: "pySigma-backend-sumologic",
    backendClass: "SumoLogicCSEBackend",
    language: "json",
  },
  // EDR
  {
    id: "log_scale",
    name: "CrowdStrike LogScale",
    category: "edr",
    package: "pySigma-backend-crowdstrike",
    backendClass: "LogScaleBackend",
    language: "crowdstrike",
  },
  {
    id: "cortex_xdr",
    name: "Cortex XDR",
    category: "edr",
    package: "pySigma-backend-cortexxdr",
    backendClass: "CortexXDRBackend",
    language: "xql",
  },
  {
    id: "carbon_black",
    name: "Carbon Black",
    category: "edr",
    package: "pySigma-backend-carbonblack",
    backendClass: "CarbonBlackBackend",
    language: "carbonblack",
  },
  {
    id: "sentinel_one_pq",
    name: "SentinelOne",
    category: "edr",
    package: "pySigma-backend-sentinelone-pq",
    backendClass: "SentinelOnePQBackend",
    language: "sentinelone",
  },
];

export const backends = allBackends.filter(
  (backend) => !backend.waitingForPysigmaRelease
);

export const backendsWaitingForPysigmaRelease = allBackends.filter(
  (backend) => backend.waitingForPysigmaRelease
);

export const backendMap = new Map(backends.map((b) => [b.id, b]));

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

export function getFileExtension(backendId: string): string {
  const extensions: Record<string, string> = {
    splunk: "spl",
    esql: "esql",
    lucene: "json",
    eql: "eql",
    kusto: "kql",
    opensearch_lucene: "json",
    open_search_ppl: "ppl",
    secops: "yaral",
    log_scale: "txt",
    sumologic_cse: "json",
    cortex_xdr: "xql",
    carbon_black: "txt",
    sentinel_one_pq: "txt",
  };
  return extensions[backendId] ?? "txt";
}
