import sigmaMeta from "../../public/sigma-rules/meta.json";
import { loadEventLogEvents } from "./eventlogs";
import { catalogEntries, catalogs } from "./evidence";
import { findingKinds, frameworks, targetHunts } from "./frameworks";
import { getCompoundTargets, loadAllTargets } from "./kapefiles";
import { RESULT_KINDS } from "./references";
import { loadRegistryArtifacts } from "./registry";
import {
  artifactPath,
  categoryPath,
  EVENTLOG_INDEX_PATH,
  filteredListPath,
  REGISTRY_INDEX_PATH,
} from "./routes";
import { createSlug } from "./slug";

// Use the same groups as the catalog pages. Only the counts are needed in
// the browser, including when a filter reveals an extra sidebar link.
function buildSectionCounts() {
  const counts: Record<string, number> = {};
  function group(rows: { category: string }[], base?: string) {
    for (const [name, entries] of Map.groupBy(rows, (row) => row.category)) {
      const path = base
        ? filteredListPath(base, createSlug(name))
        : categoryPath(name);
      counts[path] = entries.length;
    }
  }
  group(
    frameworks.flatMap((p) =>
      p.findings.flatMap((f) =>
        findingKinds(f).map((category) => ({ category }))
      )
    ),
    RESULT_KINDS["AI Framework"].path
  );
  group(loadAllTargets());
  group(loadRegistryArtifacts(), REGISTRY_INDEX_PATH);
  group(loadEventLogEvents(), EVENTLOG_INDEX_PATH);
  for (const { id, kind } of catalogs) {
    group(catalogEntries(id), RESULT_KINDS[kind].path);
  }
  for (const { slug, referencedTargets } of getCompoundTargets()) {
    counts[artifactPath(slug)] = referencedTargets.length;
  }
  return counts;
}

export const sectionCounts = buildSectionCounts();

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
