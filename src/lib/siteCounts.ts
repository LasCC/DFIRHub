import sigmaMeta from "../../public/sigma-rules/meta.json";
import { linuxArtifacts } from "../content/linux";
import { loadEventLogEvents } from "./eventlogs";
import { getCompoundTargets, loadAllTargets } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";

export function getSiteCounts(): {
  totalTargets: number;
  collectionCount: number;
  registryCount: number;
  eventLogCount: number;
  linuxCount: number;
  sigmaRuleCount: number;
} {
  return {
    collectionCount: getCompoundTargets().length,
    totalTargets: loadAllTargets().length,
    registryCount: loadRegistryArtifacts().length,
    eventLogCount: loadEventLogEvents().length,
    linuxCount: linuxArtifacts.length,
    sigmaRuleCount: sigmaMeta.ruleCount,
  };
}
