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
  runtime: "v1" | "v2";
  // Product presets keep their own schema even in a mixed comparison.
  preset?: { target: string; pipeline: string };
  extension: string;
  highlightLanguage:
    | "lucene"
    | "kusto"
    | "splunk"
    | "sql"
    | "python"
    | "javascript"
    | "json";
  // Correlation rule types the backend converts, checked against the bundled backend.
  correlationTypes?: CorrelationType[];
}

export type CorrelationType =
  | "event_count"
  | "value_count"
  | "temporal"
  | "temporal_ordered";

export interface SigmaRuleEntry {
  id: string;
  title: string;
  description: string;
  level: string;
  status: string;
  logsource: {
    category?: string;
    product?: string;
    service?: string;
  };
  tags: string[];
  author: string;
  date: string;
  filename: string;
}

export type WorkerStatus =
  | { type: "loading"; stage: string; progress: number }
  | { type: "ready"; pipelines: string[] }
  | { type: "failed"; error: string };

export interface ConvertParams {
  ruleYaml: string;
  target: string;
  packageName: string;
  pipelineNames?: string[];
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

export type WorkerMessage =
  | { type: "convert"; payload: ConvertParams }
  | { type: "validate"; payload: { ruleYaml: string } };
