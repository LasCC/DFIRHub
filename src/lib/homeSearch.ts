import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { loadEventLogEvents } from "./eventlogs";
import { getFeaturedTopics } from "./homepage";
import {
  describeTargetLocation,
  getResolvedEntries,
  loadAllTargets,
} from "./kapefiles";
import { linuxArtifacts, linuxKeywords } from "./linux";
import { loadRegistryArtifacts } from "./registry";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, linuxPath, registryPath } from "./routes";

type HomeSearchKind =
  | "Artifact"
  | "Registry"
  | "Event"
  | "Collection"
  | "Linux";

/** Short keys limit the size of the on-demand search index. */
export interface HomeSearchItem {
  /** Name */
  n: string;
  /** Link */
  h: string;
  /** What the link opens */
  k: HomeSearchKind;
  /** Where the evidence lives: a path, a registry key or a log file */
  w: string;
  /** Extra text to match: description, category, event ID */
  t: string;
  /** Details for the command palette before Pagefind runs at build time. */
  detail?: { category: string; pathCount: number; description?: string };
}

export function buildHomeSearchIndex(): HomeSearchItem[] {
  const dev = import.meta.env?.DEV;
  // A single KAPE target can cover several examples, such as Kubeconfig and AWS CLI.
  const aliases = Map.groupBy(
    getFeaturedTopics().flatMap((topic) => topic.links),
    (link) => link.href
  );
  const artifacts: HomeSearchItem[] = loadAllTargets().map((target) => ({
    h: artifactPath(target.slug),
    k: target.isCompound ? "Collection" : "Artifact",
    n: target.name,
    t: [
      target.category,
      target.description ?? "",
      ...target.referencedTargets,
      ...(aliases.get(artifactPath(target.slug)) ?? []).map(
        (link) => link.name
      ),
    ].join(" "),
    w: describeTargetLocation(target),
    detail: dev
      ? {
          category: target.category,
          description: target.description,
          pathCount: getResolvedEntries(target).length,
        }
      : undefined,
  }));
  const registry: HomeSearchItem[] = loadRegistryArtifacts().map((artifact) => {
    const [first] = artifact.entries;
    return {
      h: registryPath(artifact.slug),
      k: "Registry",
      n: artifact.name,
      t: artifact.category,
      w: first ? (toLivePath(first) ?? first.keyPath) : "",
      detail: dev
        ? {
            category: "Registry",
            description: artifact.summary,
            pathCount: artifact.entries.length,
          }
        : undefined,
    };
  });
  const events: HomeSearchItem[] = loadEventLogEvents().map((event) => ({
    h: eventLogPath(event.slug),
    k: "Event",
    n: `${event.eventId} ${event.title}`,
    t: `${event.eventId} ${event.channelLabel}`,
    w: event.logFile,
    detail: dev
      ? {
          category: "Event log",
          description: getEventLogInsight(event.slug)?.answer || event.summary,
          pathCount: getEventFields(event, getEventLogInsight(event.slug))
            .length,
        }
      : undefined,
  }));
  const linux = linuxArtifacts.map<HomeSearchItem>((artifact) => ({
    h: linuxPath(artifact.slug),
    k: "Linux",
    n: artifact.name,
    t: `Linux ${artifact.name} ${linuxKeywords(artifact)} ${artifact.summary}`,
    w: artifact.paths[0].path,
    detail: dev
      ? {
          category: artifact.category,
          description: artifact.summary,
          pathCount: artifact.paths.length,
        }
      : undefined,
  }));
  return [...artifacts, ...registry, ...events, ...linux];
}
