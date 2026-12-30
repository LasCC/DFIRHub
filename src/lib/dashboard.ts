import type { SearchHitKind } from "@/lib/references";

import { getArtifactInsight } from "./artifactInsights";
import { getEventLogInsight } from "./eventLogInsights";
import { eventKeywords, loadEventLogEvents } from "./eventlogs";
import { evidence, evidenceKeywords } from "./evidence";
import { frameworks, frameworkKeywords } from "./frameworks";
import { targetLocations, loadAllTargets, referenceName } from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { getRegistryInsight } from "./registryInsights";
import { toLivePath } from "./registryQueries";
import { artifactPath, eventLogPath, linuxPath, registryPath } from "./routes";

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

// Start with useful examples from each source. The rest of the
// directory stays alphabetical and follows the project data automatically.
const featured = [
  artifactPath("prefetch"),
  registryPath("userassist"),
  eventLogPath("security/4624"),
  linuxPath("ssh-logins"),
  "/containers/docker-events",
  "/kubernetes/pod-status",
  "/cloud/aws-cloudtrail",
  "/ai-framework/artex",
  artifactPath("amcache"),
  artifactPath("kapetriage"),
  eventLogPath("security/4688"),
  artifactPath("jumplists"),
  registryPath("usbstor"),
  artifactPath("srum"),
  artifactPath("chrome"),
  eventLogPath("system/7045"),
  registryPath("recentdocs"),
];
const priority = (row: Reference) => {
  const index = featured.indexOf(row.url);
  return index === -1 ? featured.length : index;
};

export function buildDirectory(): Reference[] {
  const targets = loadAllTargets().map<Reference>((target) => ({
    url: artifactPath(target.slug),
    kind: target.isCompound ? "Collection" : "Artifact",
    name: target.name,
    category: target.category,
    keywords: target.keywords && `${target.keywords} ${target.description}`,
    ...(target.isCompound
      ? { location: target.referencedTargets.map(referenceName).join(", ") }
      : targetLocations(target)),
    description: getArtifactInsight(target.slug)?.proves ?? target.description,
  }));
  const registry = loadRegistryArtifacts().map<Reference>((entry) => {
    const first = entry.entries[0];
    return {
      url: registryPath(entry.slug),
      kind: "Registry",
      name: entry.name,
      category: entry.category,
      location: first ? (toLivePath(first) ?? first.keyPath) : "",
      description: getRegistryInsight(entry.slug)?.answer ?? entry.summary,
    };
  });
  const events = loadEventLogEvents().map<Reference>((event) => ({
    url: eventLogPath(event.slug),
    kind: "EventLog",
    name: `${event.eventId} · ${event.title}`,
    category: event.channelLabel,
    artworkCategory: event.category,
    location: event.logFile,
    keywords: eventKeywords(event),
    description: getEventLogInsight(event.slug)?.answer || event.summary,
  }));
  const entries = evidence.map<Reference>((artifact) => ({
    url: artifact.href,
    kind: artifact.catalog.kind,
    name: artifact.name,
    category: artifact.category,
    artworkCategory: artifact.icon,
    location: artifact.locations[0].locator,
    description: artifact.summary,
    keywords: evidenceKeywords(artifact),
  }));
  const profiles = frameworks.map<Reference>((profile) => ({
    url: profile.href,
    name: profile.name,
    kind: "AI Framework",
    category: "AI tools",
    location: profile.findings[0].indicators[0],
    otherPaths: profile.findings
      .flatMap((f) => f.indicators)
      .slice(1)
      .join("\n"),
    description: profile.summary,
    keywords: frameworkKeywords(profile),
  }));
  return [...targets, ...registry, ...events, ...entries, ...profiles].toSorted(
    (a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name, "en")
  );
}
