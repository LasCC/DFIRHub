import { targetLocations } from "../../lib/kapefiles";
import type { KapeTarget } from "../../lib/kapefiles";
import { artifactPath } from "../../lib/routes";
import { createSlug } from "../../lib/slug";
import { shortenWindowsPath } from "../../lib/windowsPath";
import { collectionRow } from "./collectionRow";
import { targetRow } from "./targetRow";

interface CatalogEntry {
  category: string;
  provider?: string;
  slug: string;
  href: string;
  name: string;
  description?: string;
  path?: string;
  location?: string;
  paths?: string;
  detail: string;
  count?: string;
  eventId?: number;
  keywords?: string;
  icon?: string;
  isCollection?: boolean;
}

// The index and dedicated category pages should match the same files,
// including paths beyond the one shown and the contents of KAPE collections.
export function catalogTarget(target: KapeTarget) {
  const row = targetRow(target);
  // Some collections live in Apps or Antivirus, and SQLiteDatabases lists paths directly.
  const collection =
    target.isCompound || row.category === "Compound"
      ? collectionRow(target)
      : null;
  // Keep the original casing and boundaries for the matching preview. The
  // first path, like the detail page, prefers a current profile over XP.
  const { location, otherPaths } = targetLocations(target);
  const preview = collection?.examples ?? shortenWindowsPath(location);
  const keywords = [
    row.description,
    target.keywords,
    collection?.search,
    collection && [location, otherPaths].join(" "),
  ]
    .filter(Boolean)
    .join(" ");
  return {
    ...row,
    description: preview || row.description,
    detail: target.category,
    href: artifactPath(row.slug),
    isCollection: Boolean(collection),
    keywords,
    // The primary location is already present on the link as data-full-path.
    paths: !collection && location ? (otherPaths ?? "") : undefined,
    location: collection ? preview : location,
  };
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
