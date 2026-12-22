export const RESULT_KINDS = {
  Artifact: {
    action: "Open artifact",
    unit: "path",
    locationLabel: "path",
    nav: "artifacts",
    label: "Artifacts",
  },
  Registry: {
    action: "Open registry artifact",
    unit: "key",
    locationLabel: "key",
    nav: "registry",
    label: "Registry",
  },
  EventLog: {
    action: "Open event",
    unit: "field",
    locationLabel: "log file",
    nav: "eventlogs",
    label: "Event logs",
  },
  Collection: {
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
