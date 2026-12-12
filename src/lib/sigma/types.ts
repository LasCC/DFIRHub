import type { Logsource } from "./sigma-mapping";

export interface ConversionResult extends ConvertResult {
  backend: string;
}

export type RuleCheckSeverity = "error" | "high" | "medium" | "low";

export type RuleCheckDetailValue =
  | string
  | number
  | boolean
  | null
  | RuleCheckDetailValue[];

export interface RuleCheck {
  code: string;
  severity: RuleCheckSeverity;
  message: string;
  details: Record<string, RuleCheckDetailValue>;
  line: number | null;
}

export interface BackendConfig {
  id: string;
  name: string;
  category: "siem" | "edr";
  package: string;
  extension: string;
  highlightLanguage:
    | "lucene"
    | "kusto"
    | "sql"
    | "python"
    | "javascript"
    | "json";
  // Correlation rule types the backend converts, checked against pySigma 1.3.3.
  correlationTypes?: CorrelationType[];
  // Values for the backend's correlation_method argument; the first is the default.
  correlationMethods?: string[];
}

export type CorrelationType =
  | "event_count"
  | "value_count"
  | "temporal"
  | "temporal_ordered";

export interface ExportPackageOptions {
  rule: string;
  conversions: Map<string, string>;
  metadata: {
    title: string;
    level: string;
    mitre?: string[];
    description?: string;
    author?: string;
  };
}

export interface SigmaRuleEntry {
  id: string;
  title: string;
  description: string;
  level: string;
  status: string;
  logsource: Logsource;
  tags: string[];
  author: string;
  date: string;
  filename: string;
}

export interface WorkerStatus {
  stage: string;
  progress: number;
  ready: boolean;
}

export interface ConvertParams {
  ruleYaml: string;
  target: string;
  packageName: string;
  pipelineNames?: string[];
  pipelineYmls?: string[];
  filterYml?: string;
  outputFormat?: string;
  correlationMethod?: string;
  backendOptions?: Record<string, unknown>;
}

export interface ConvertResult {
  success: boolean;
  query?: string;
  error?: string;
  errorType?: string;
}

export interface ValidateResult {
  success: boolean;
  checks?: RuleCheck[];
  error?: string;
}

export interface PipelineInfo {
  name: string;
  description: string;
}

export type WorkerMessage =
  | { type: "convert"; payload: ConvertParams }
  | { type: "validate"; payload: { ruleYaml: string } }
  | { type: "get_pipelines"; payload: { backend?: string } };

export interface StatusUpdate extends WorkerStatus {
  type: "status_update";
}
