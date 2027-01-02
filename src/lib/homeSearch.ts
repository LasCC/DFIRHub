import { getFeaturedTopics } from "./homepage";
import { referenceIndex } from "./referenceIndex";
import type { SearchHitKind } from "./references";

type HomeSearchKind = Exclude<SearchHitKind, "EventLog"> | "Event";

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
  // A single KAPE target can cover several examples.
  const aliases = Map.groupBy(
    getFeaturedTopics()
      .flatMap((topic) => topic.links)
      .filter(
        (link) => link.source === "artifacts" || link.source === "collections"
      ),
    (link) => link.href
  );
  return referenceIndex.map(({ reference, searchText, detail }) => {
    const { url, kind, name, location, otherPaths } = reference;
    const examples = aliases.get(url);
    const text = examples
      ? [searchText, ...examples.map((link) => link.name)].join(" ")
      : searchText;
    return {
      h: url,
      k: kind === "EventLog" ? "Event" : kind,
      n: name,
      // Framework indicators are already searchable in the text. Only
      // Windows file paths support jumping to a matching secondary path.
      ...(kind === "AI Framework"
        ? { w: location, t: text }
        : { t: text, w: location, paths: otherPaths }),
      detail: import.meta.env?.DEV ? detail() : undefined,
    };
  });
}
