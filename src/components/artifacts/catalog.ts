import { LOCAL_TARGETS, targetLocations } from "../../lib/kapefiles";
import type { KapeTarget } from "../../lib/kapefiles";
import { artifactPath } from "../../lib/routes";
import { createSlug } from "../../lib/slug";
import { catalogHighlights } from "./catalogHighlights";
import type { CatalogId } from "./catalogHighlights";
import { collectionRow } from "./collectionRow";
import { targetRow } from "./targetRow";

export interface CatalogEntry {
  category: string;
  provider?: string;
  slug: string;
  href: string;
  name: string;
  description?: string;
  path?: string;
  otherPaths?: string;
  scope?: string;
  detail: string;
  count?: string;
  eventId?: number;
  keywords?: string;
  icon?: string;
}

function catalogTarget(target: KapeTarget): CatalogEntry {
  const row = targetRow(target);
  // Some collections live in Apps or Antivirus, and SQLiteDatabases lists paths directly.
  const collection =
    target.isCompound || row.category === "Compound"
      ? collectionRow(target)
      : null;
  const { location, otherPaths } = targetLocations(target);
  const keywords = [
    row.description,
    target.keywords,
    collection?.search,
    collection && [location, otherPaths].join(" "),
  ]
    .filter(Boolean)
    .join(" ");
  return {
    category: row.category,
    slug: row.slug,
    name: row.name,
    count: row.count,
    detail: target.category,
    href: artifactPath(row.slug),
    icon: collection ? "compound" : undefined,
    keywords,
    path: collection ? undefined : location,
    otherPaths: collection ? undefined : otherPaths,
    scope: collection?.examples || (location ? undefined : row.description),
  };
}

export function catalogTargets(targets: KapeTarget[]) {
  // Interleave local definitions with upstream targets in their own category.
  // Leave the source order untouched for categories without local additions.
  const sorted = new Map<string, ArrayIterator<KapeTarget>>();
  for (const [category, entries] of Map.groupBy(targets, (t) => t.category)) {
    if (entries.some((entry) => entry.sourceFolder === LOCAL_TARGETS)) {
      entries.sort((a, b) => a.name.localeCompare(b.name));
      sorted.set(category, entries.values());
    }
  }
  return targets.map((target) =>
    catalogTarget(sorted.get(target.category)?.next().value ?? target)
  );
}

export function catalogCollection(
  row: ReturnType<typeof collectionRow>
): CatalogEntry {
  return {
    category: "Compound",
    slug: row.slug,
    href: artifactPath(row.slug),
    name: row.topic,
    detail: row.name,
    scope: row.examples,
    count: row.count,
    keywords: row.search,
  };
}

export function catalogCategories<T extends { category: string }>(
  catalog: CatalogId,
  entries: T[]
) {
  const highlights = catalogHighlights[catalog] ?? {};
  const groups = Map.groupBy(entries, (entry) => entry.category);
  const categories = new Set([...Object.keys(highlights), ...groups.keys()]);
  return [...categories].flatMap((label) => {
    const items = groups.get(label);
    return items
      ? [
          {
            id: createSlug(label),
            label,
            items,
            highlights: highlights[label] ?? [],
          },
        ]
      : [];
  });
}

export function groupCatalog(catalog: CatalogId, entries: CatalogEntry[]) {
  const ordered = entries.map((entry, order) => ({ ...entry, order }));
  return catalogCategories(catalog, ordered).map(
    ({ id, label, items, highlights }) => {
      const featured = new Map(
        highlights.map((item) =>
          typeof item === "string" ? [item, undefined] : item
        )
      );
      const bySlug = new Map(items.map((item) => [item.slug, item]));
      const first = [...featured.keys()].flatMap(
        (slug) => bySlug.get(slug) ?? []
      );
      const rows = [...new Set([...first, ...items])].map((item) => ({
        ...item,
        caption: featured.get(item.slug),
      }));
      return { id, label, items: rows };
    }
  );
}

export type CatalogSection = ReturnType<typeof groupCatalog>[number];
