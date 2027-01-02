import { getArtifactInsight } from "./artifactInsights";
import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { eventKeywords, loadEventLogEvents } from "./eventlogs";
import { evidence, evidenceKeywords } from "./evidence";
import { frameworks, frameworkKeywords } from "./frameworks";
import {
  getResolvedEntries,
  loadAllTargets,
  referenceName,
  targetLocations,
} from "./kapefiles";
import type { SearchHitKind } from "./references";
import { loadRegistryArtifacts } from "./registry";
import { getRegistryInsight } from "./registryInsights";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, registryPath } from "./routes";

export interface Reference {
  url: string;
  kind: SearchHitKind;
  name: string;
  category: string;
  artworkCategory?: string;
  location: string;
  otherPaths?: string;
  description: string;
  keywords?: string;
}

interface IndexedReference {
  reference: Reference;
  searchText: string;
  memberNames?: string;
  // Only the development fallback for Pagefind needs resolved paths and fields.
  detail: () => { category: string; description: string; pathCount: number };
}

const targets = loadAllTargets().map<IndexedReference>((target) => {
  const { location, otherPaths } = targetLocations(target);
  return {
    reference: {
      url: artifactPath(target.slug),
      kind: target.isCompound ? "Collection" : "Artifact",
      name: target.name,
      category: target.category,
      keywords: target.keywords && `${target.keywords} ${target.description}`,
      location,
      otherPaths: target.isCompound ? undefined : otherPaths,
      // Loading the editorial description validates KAPE modules. Home search
      // only needs the source description, so defer this work to the directory.
      get description() {
        return getArtifactInsight(target.slug)?.proves ?? target.description;
      },
    },
    // A collection can have its own path in addition to the targets it names.
    memberNames: target.isCompound
      ? target.referencedTargets.map(referenceName).join(", ")
      : undefined,
    searchText: [
      target.category,
      ...(target.keywords ? [target.keywords] : []),
      target.description,
      ...target.referencedTargets,
    ].join(" "),
    detail: () => ({
      category: target.category,
      description: target.description,
      pathCount: getResolvedEntries(target).length,
    }),
  };
});

const registry = loadRegistryArtifacts().map<IndexedReference>((entry) => {
  const [first] = entry.entries;
  return {
    reference: {
      url: registryPath(entry.slug),
      kind: "Registry",
      name: entry.name,
      category: entry.category,
      location: first ? (toLivePath(first) ?? first.keyPath) : "",
      description: getRegistryInsight(entry.slug)?.answer ?? entry.summary,
    },
    searchText: entry.category,
    detail: () => ({
      category: "Registry",
      description: entry.summary,
      pathCount: entry.entries.length,
    }),
  };
});

const events = loadEventLogEvents().map<IndexedReference>((event) => {
  const insight = getEventLogInsight(event.slug);
  const description = insight?.answer || event.summary;
  const keywords = eventKeywords(event);
  return {
    reference: {
      url: eventLogPath(event.slug),
      kind: "EventLog",
      name: `${event.eventId} ${event.title}`,
      category: event.channelLabel,
      artworkCategory: event.category,
      location: event.logFile,
      keywords,
      description,
    },
    searchText: keywords,
    detail: () => ({
      category: "Event log",
      description,
      pathCount: getEventFields(event, insight).length,
    }),
  };
});

const entries = evidence.map<IndexedReference>((artifact) => {
  const keywords = evidenceKeywords(artifact);
  return {
    reference: {
      url: artifact.href,
      kind: artifact.catalog.kind,
      name: artifact.name,
      category: artifact.category,
      artworkCategory: artifact.icon,
      location: artifact.locations[0].locator,
      description: artifact.summary,
      keywords,
    },
    searchText: `${artifact.name} ${keywords} ${artifact.summary}`,
    detail: () => ({
      category: artifact.category,
      description: artifact.summary,
      pathCount: artifact.locations.length,
    }),
  };
});

const profiles = frameworks.map<IndexedReference>((profile) => {
  const keywords = frameworkKeywords(profile);
  const category = "AI tools";
  return {
    reference: {
      url: profile.href,
      name: profile.name,
      kind: "AI Framework",
      category,
      location: profile.findings[0].indicators[0],
      otherPaths: profile.findings
        .flatMap((f) => f.indicators)
        .slice(1)
        .join("\n"),
      description: profile.summary,
      keywords,
    },
    searchText: `${keywords} ${profile.summary}`,
    detail: () => ({
      category,
      description: profile.summary,
      pathCount: profile.findings.length,
    }),
  };
});

// Keep source order for home search. Its ranking also depends on the order
// of terms inside searchText. The dashboard applies its own display order.
export const referenceIndex: readonly IndexedReference[] = [
  ...targets,
  ...registry,
  ...events,
  ...entries,
  ...profiles,
];
