import {
  ARTIFACTS_PATH,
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
  kind: SearchHitKind;
  title: string;
  url: string;
}
