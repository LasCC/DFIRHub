import { loadEventLogEvents } from "./eventlogs";
import { joinPathAndMask } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import { getIndividualTargets } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, registryPath } from "./routes";

type HomeSearchKind = "Artifact" | "Registry" | "Event";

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
  const artifacts: HomeSearchItem[] = getIndividualTargets().map((target) => ({
    h: artifactPath(target.slug),
    k: "Artifact",
    n: target.name,
    t: `${target.category} ${target.description ?? ""}`,
    w: describeTargetLocation(target),
  }));
  const registry: HomeSearchItem[] = loadRegistryArtifacts().map((artifact) => {
    const [first] = artifact.entries;
    return {
      h: registryPath(artifact.slug),
      k: "Registry",
      n: artifact.name,
      t: artifact.category,
      w: first ? (toLivePath(first) ?? first.keyPath) : "",
    };
  });
  const events: HomeSearchItem[] = loadEventLogEvents().map((event) => ({
    h: eventLogPath(event.slug),
    k: "Event",
    n: `${event.eventId} ${event.title}`,
    t: `${event.eventId} ${event.channelLabel}`,
    w: event.logFile,
  }));
  return [...artifacts, ...registry, ...events];
}
