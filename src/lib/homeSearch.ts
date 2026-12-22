import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { loadEventLogEvents } from "./eventlogs";
import { joinPathAndMask } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import { getResolvedEntries, loadAllTargets } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, registryPath } from "./routes";

type HomeSearchKind = "Artifact" | "Registry" | "Event" | "Collection";

/** One row of the home search. Short keys keep the inlined index small. */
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

// Prefer a current Windows path over the XP-era profile folder.
const LEGACY_PROFILE_PATTERN = /documents and settings/iu;

export function describeTargetLocation(target: KapeTarget): string {
  const first =
    target.entries.find((entry) => !LEGACY_PROFILE_PATTERN.test(entry.path)) ??
    target.entries[0];
  if (!first) {
    return "";
  }
  return joinPathAndMask(first.path, first.fileMask);
}

export function buildHomeSearchIndex(): HomeSearchItem[] {
  const dev = import.meta.env?.DEV;
  const artifacts: HomeSearchItem[] = loadAllTargets().map((target) => ({
    h: artifactPath(target.slug),
    k: target.isCompound ? "Collection" : "Artifact",
    n: target.name,
    t: [
      target.category,
      target.description ?? "",
      ...target.referencedTargets,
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
  return [...artifacts, ...registry, ...events];
}
