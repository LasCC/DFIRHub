export const RESULT_KINDS = {
  Artifact: { action: "Open artifact", unit: "path", canCopy: true },
  Collection: { action: "Open collection", unit: "path", canCopy: true },
  EventLog: { action: "Open event", unit: "field", canCopy: false },
  Registry: { action: "Open registry artifact", unit: "key", canCopy: false },
} as const;

type SearchHitKind = keyof typeof RESULT_KINDS;

export function categoryLabel(category: string): string {
  return category === "Compound" ? "Collection" : category;
}

export function isSearchHitKind(value: unknown): value is SearchHitKind {
  return typeof value === "string" && Object.hasOwn(RESULT_KINDS, value);
}

export interface SearchSummary {
  category: string;
  kapeName?: string;
  kind: SearchHitKind;
  title: string;
  url: string;
}
