import {
  getEventBySlug,
  loadEventLogEvents,
  REMOTE_ACCESS_CATEGORY,
} from "./eventlogs";
import type { EventLogEvent } from "./eventlogs";
import type { KapeTarget } from "./kapefiles";
import {
  findCollectionsContaining,
  getIndividualTargets,
  resolveCompoundReferences,
  getTargetBySlug,
} from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { getHiveInfo, hivesForTarget } from "./registryHives";

export function registryForTarget(slug: string) {
  const hives = hivesForTarget(slug);
  const artifacts = hives.length
    ? loadRegistryArtifacts().filter((artifact) =>
        artifact.hives.some((hive) => hives.includes(hive))
      )
    : [];
  return { artifacts, hives };
}

export function targetsForHives(hives: string[]) {
  const slugs = new Set(hives.map((hive) => getHiveInfo(hive).target));
  return [...slugs].flatMap((slug) =>
    slug ? (getTargetBySlug(slug) ?? []) : []
  );
}

const KEY_EVENTLOG_SLUGS = [
  "security/4624",
  "security/4625",
  "security/4634",
  "security/4648",
  "security/4672",
  "security/4688",
  "security/4697",
  "security/4698",
  "security/4720",
  "security/4732",
  "security/1102",
  "system/7045",
  "system/104",
  "powershell/4104",
  "windows-powershell/400",
  "sysmon/1",
  "sysmon/3",
  "terminalservices-localsessionmanager/21",
  "terminalservices-remoteconnectionmanager/1149",
  "taskscheduler/106",
  "windows-defender/1116",
  "bits-client/59",
  "wmi-activity/5861",
];

export const EVENT_LOG_TARGET = "eventlogs";

export function getEventLogEventsForKapeTarget(
  targetSlug: string
): EventLogEvent[] {
  if (targetSlug === EVENT_LOG_TARGET) {
    return KEY_EVENTLOG_SLUGS.flatMap((slug) => getEventBySlug(slug) ?? []);
  }
  if (targetSlug === "eventlogs-rdp") {
    return loadEventLogEvents().filter(
      (event) => event.category === REMOTE_ACCESS_CATEGORY
    );
  }
  return [];
}

const RELATED_ARTIFACT_LIMIT = 8;
const SAME_CATEGORY_BONUS = 0.05;
const MAX_FOCUSED_COLLECTION_SIZE = 100;

function scoreSharedCollections(
  ownCollectionSizes: Map<string, number>,
  candidate: KapeTarget
): number {
  let score = 0;
  for (const collection of findCollectionsContaining(candidate.slug)) {
    const size = ownCollectionSizes.get(collection.slug);
    if (size) {
      score += 1 / size;
    }
  }
  return score;
}

export function findRelatedArtifacts(target: KapeTarget): KapeTarget[] {
  if (target.isCompound) {
    return [];
  }
  const ownCollectionSizes = new Map(
    findCollectionsContaining(target.slug)
      .map((collection) => ({
        size: resolveCompoundReferences(collection).length,
        slug: collection.slug,
      }))
      .filter(({ size }) => size > 1 && size <= MAX_FOCUSED_COLLECTION_SIZE)
      .map(({ slug, size }) => [slug, size])
  );
  if (ownCollectionSizes.size === 0) {
    return [];
  }

  return getIndividualTargets()
    .filter((candidate) => candidate.slug !== target.slug)
    .map((candidate) => ({
      candidate,
      sharedScore: scoreSharedCollections(ownCollectionSizes, candidate),
      sameCategory: candidate.category === target.category,
    }))
    .filter(({ sharedScore }) => sharedScore > 0)
    .map(({ candidate, sharedScore, sameCategory }) => ({
      candidate,
      score: sharedScore + (sameCategory ? SAME_CATEGORY_BONUS : 0),
    }))
    .toSorted(
      (left, right) =>
        right.score - left.score ||
        left.candidate.name.localeCompare(right.candidate.name)
    )
    .slice(0, RELATED_ARTIFACT_LIMIT)
    .map(({ candidate }) => candidate);
}
