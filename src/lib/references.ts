import {
  ARTIFACTS_PATH,
  AI_FRAMEWORK_PATH,
  CLOUD_PATH,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  LINUX_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  EVENTLOG_INDEX_PATH,
  COLLECTIONS_PATH,
} from "./routes";

export const RESULT_KINDS = {
  Artifact: {
    singular: "Artifact",
    path: ARTIFACTS_PATH,
    browse: "Browse artifacts",
    action: "Open artifact",
    unit: "path",
    locationLabel: "path",
    nav: "artifacts",
    label: "Artifacts",
  },
  Registry: {
    singular: "Registry",
    path: REGISTRY_INDEX_PATH,
    browse: "Browse registry artifacts",
    action: "Open registry artifact",
    unit: "key",
    locationLabel: "key",
    nav: "registry",
    label: "Registry",
  },
  EventLog: {
    singular: "Event log",
    path: EVENTLOG_INDEX_PATH,
    browse: "Browse event logs",
    action: "Open event",
    unit: "field",
    locationLabel: "log file",
    nav: "eventlogs",
    label: "Event logs",
  },
  Linux: {
    singular: "Linux artifact",
    path: LINUX_INDEX_PATH,
    browse: "Browse Linux artifacts",
    action: "Open Linux artifact",
    unit: "path",
    locationLabel: "path",
    nav: "linux",
    label: "Linux artifacts",
  },
  Container: {
    singular: "Container artifact",
    path: CONTAINERS_PATH,
    browse: "Browse container artifacts",
    action: "Open container artifact",
    unit: "location",
    locationLabel: "location",
    nav: "containers",
    label: "Containers",
  },
  Kubernetes: {
    singular: "Kubernetes artifact",
    path: KUBERNETES_PATH,
    browse: "Browse Kubernetes artifacts",
    action: "Open Kubernetes artifact",
    unit: "location",
    locationLabel: "location",
    nav: "kubernetes",
    label: "Kubernetes",
  },
  Cloud: {
    singular: "Cloud artifact",
    path: CLOUD_PATH,
    browse: "Browse cloud artifacts",
    action: "Open cloud artifact",
    unit: "location",
    locationLabel: "location",
    nav: "cloud",
    label: "Cloud",
  },
  "AI Framework": {
    singular: "AI framework profile",
    path: AI_FRAMEWORK_PATH,
    browse: "Browse AI framework artifacts",
    action: "Open AI framework profile",
    unit: "finding",
    locationLabel: "indicator",
    nav: "ai-framework",
    label: "AI Framework",
  },
  Collection: {
    singular: "Collection",
    path: COLLECTIONS_PATH,
    browse: "Browse collections",
    action: "Open collection",
    unit: "path",
    locationLabel: "path",
    nav: "collections",
    label: "Collections",
  },
} as const;

export type SearchHitKind = keyof typeof RESULT_KINDS;

export function quickFindTitle(kind: SearchHitKind, name: string) {
  return kind === "EventLog"
    ? name.replace(/^(?<id>\d+) /u, "Event ID $<id>: ")
    : name;
}

export function categoryLabel(category: string): string {
  return category === "Compound" ? "Collection" : category;
}

export function isSearchHitKind(value: unknown): value is SearchHitKind {
  return typeof value === "string" && Object.hasOwn(RESULT_KINDS, value);
}

export interface SearchSummary {
  category: string;
  description?: string;
  location?: string;
  pathFilter?: string;
  kind: SearchHitKind;
  title: string;
  url: string;
}
