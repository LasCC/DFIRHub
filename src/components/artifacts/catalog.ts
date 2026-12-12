import { createSlug } from "../../lib/slug";

export interface CatalogEntry {
  category: string;
  slug: string;
  href: string;
  name: string;
  description?: string;
  detail: string;
  count?: string;
  eventId?: number;
  keywords?: string;
}

// The card can use a shorter label than the full search result.
type Highlight = string | [slug: string, label: string];

export function groupCatalog(
  entries: CatalogEntry[],
  highlights: Record<string, Highlight[]>
) {
  const groups = Map.groupBy(
    entries.map((entry, order) => ({ ...entry, order })),
    (entry) => entry.category
  );
  const categories = new Set([...Object.keys(highlights), ...groups.keys()]);
  return [...categories].flatMap((label) => {
    const items = groups.get(label);
    if (!items) {
      return [];
    }
    const featured = new Map(
      (highlights[label] ?? []).map((item) =>
        typeof item === "string" ? [item, undefined] : item
      )
    );
    const bySlug = new Map(items.map((item) => [item.slug, item]));
    const first = [...featured.keys()].flatMap(
      (slug) => bySlug.get(slug) ?? []
    );
    const rows = [...new Set([...first, ...items])].map((item) => {
      const caption = featured.get(item.slug);
      const search = [
        item.name,
        item.slug,
        label,
        item.detail === label ? undefined : item.detail,
        item.description,
        item.keywords,
        caption,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return { ...item, caption, search };
    });
    return [{ id: createSlug(label), label, items: rows }];
  });
}

export type CatalogSection = ReturnType<typeof groupCatalog>[number];
