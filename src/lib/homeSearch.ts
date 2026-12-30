import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { eventKeywords, loadEventLogEvents } from "./eventlogs";
import { evidence, evidenceKeywords } from "./evidence";
import { frameworks, frameworkKeywords } from "./frameworks";
import { getFeaturedTopics } from "./homepage";
import {
  targetLocations,
  getResolvedEntries,
  loadAllTargets,
} from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, registryPath } from "./routes";

type HomeSearchKind =
  | "Artifact"
  | "Registry"
  | "Event"
  | "Collection"
  | "Linux"
  | "Container"
  | "Kubernetes"
  | "AI Framework"
  | "Cloud";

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
  /** Other locations, separated by newlines. */
  paths?: string;
  /** Extra text to match: description, category, event ID */
  t: string;
  /** Details for the command palette before Pagefind runs at build time. */
  detail?: { category: string; pathCount: number; description?: string };
}

export function buildHomeSearchIndex(): HomeSearchItem[] {
  const dev = import.meta.env?.DEV;
  // A single KAPE target can cover several examples.
  const aliases = Map.groupBy(
    getFeaturedTopics().flatMap((topic) => topic.links),
    (link) => link.href
  );
  const artifacts: HomeSearchItem[] = loadAllTargets().map((target) => {
    const { location, otherPaths } = targetLocations(target);
    return {
      h: artifactPath(target.slug),
      k: target.isCompound ? "Collection" : "Artifact",
      n: target.name,
      t: [
        target.category,
        ...(target.keywords ? [target.keywords] : []),
        target.description ?? "",
        ...target.referencedTargets,
        ...(aliases.get(artifactPath(target.slug)) ?? []).map(
          (link) => link.name
        ),
      ].join(" "),
      w: location,
      paths: target.isCompound ? undefined : otherPaths,
      detail: dev
        ? {
            category: target.category,
            description: target.description,
            pathCount: getResolvedEntries(target).length,
          }
        : undefined,
    };
  });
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
    t: eventKeywords(event),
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
  const entries = evidence.map<HomeSearchItem>((artifact) => ({
    h: artifact.href,
    k: artifact.catalog.kind,
    n: artifact.name,
    t: `${artifact.name} ${evidenceKeywords(artifact)} ${artifact.summary}`,
    w: artifact.locations[0].locator,
    detail: dev
      ? {
          category: artifact.category,
          description: artifact.summary,
          pathCount: artifact.locations.length,
        }
      : undefined,
  }));
  const profiles = frameworks.map<HomeSearchItem>((profile) => ({
    h: profile.href,
    k: "AI Framework",
    n: profile.name,
    w: profile.findings[0].indicators[0],
    t: frameworkKeywords(profile) + " " + profile.summary,
    detail: dev
      ? {
          category: "AI tools",
          description: profile.summary,
          pathCount: profile.findings.length,
        }
      : undefined,
  }));
  return [...artifacts, ...registry, ...events, ...entries, ...profiles];
}
