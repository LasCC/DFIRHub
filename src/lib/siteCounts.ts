import sigmaMeta from "../../public/sigma-rules/meta.json";
import { loadEventLogEvents } from "./eventlogs";
import { catalogEntries } from "./evidence";
import { frameworks, targetHunts } from "./frameworks";
import { getCompoundTargets, loadAllTargets } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";

export function getSiteCounts(): {
  totalTargets: number;
  collectionCount: number;
  registryCount: number;
  eventLogCount: number;
  linuxCount: number;
  containerCount: number;
  kubernetesCount: number;
  cloudCount: number;
  aiFrameworkCount: number;
  targetHuntCount: number;
  sigmaRuleCount: number;
} {
  return {
    collectionCount: getCompoundTargets().length,
    totalTargets: loadAllTargets().length,
    registryCount: loadRegistryArtifacts().length,
    eventLogCount: loadEventLogEvents().length,
    linuxCount: catalogEntries("linux").length,
    containerCount: catalogEntries("containers").length,
    kubernetesCount: catalogEntries("kubernetes").length,
    cloudCount: catalogEntries("cloud").length,
    aiFrameworkCount: frameworks.length,
    targetHuntCount: targetHunts.length,
    sigmaRuleCount: sigmaMeta.ruleCount,
  };
}
