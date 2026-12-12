import sigmaMeta from "../../public/sigma-rules/meta.json";
import { loadEventLogEvents } from "./eventlogs";
import { loadAllTargets } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";

export function getSiteCounts(): {
  totalTargets: number;
  registryCount: number;
  eventLogCount: number;
  sigmaRuleCount: number;
} {
  return {
    totalTargets: loadAllTargets().length,
    registryCount: loadRegistryArtifacts().length,
    eventLogCount: loadEventLogEvents().length,
    sigmaRuleCount: sigmaMeta.ruleCount,
  };
}
