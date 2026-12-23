import type { SourceReference } from "../../lib/referenceLinks";

type Inspection = [label: string, command: string, note: string];

export interface LinuxArtifact {
  slug: string;
  name: string;
  category: string;
  icon: string;
  summary: string;
  format: string;
  paths: [path: string, note: string][];
  fields: [field: string, meaning: string][];
  limit: string;
  observation?: string;
  offline: Inspection;
  live: Inspection;
  related: string[];
  sources: SourceReference[];
}
