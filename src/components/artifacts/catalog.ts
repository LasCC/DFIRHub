import { shortenWindowsPath } from "../../lib/artifactEvidence";
import { describeTargetLocation } from "../../lib/homeSearch";
import { joinPathAndMask } from "../../lib/kapeEntries";
import type { KapeTarget } from "../../lib/kapefiles";
import { artifactPath } from "../../lib/routes";
import { createSlug } from "../../lib/slug";
import { collectionRow } from "./collectionRow";
import { targetRow } from "./targetRow";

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
  const location = describeTargetLocation(target);
  const preview = collection?.examples ?? shortenWindowsPath(location);
  const keywords = [
    row.description,
    collection?.search,
    ...target.entries.map(({ path, fileMask }) =>
      joinPathAndMask(path, fileMask)
    ),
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

// Several Registry and event categories describe the same sources as the
// artifact directory. Keep a generic glyph available for new upstream names.
const artwork: Record<string, string> = {
  apps: "apps",
  windows: "windows",
  browsers: "browsers",
  antivirus: "antivirus",
  logs: "logs",
  p2p: "p2p",
  compound: "compound",
  "web-browsers": "browsers",
  "third-party-applications": "apps",
  "network-shares": "p2p",
  "volume-shadow-copies": "compound",
  "event-logs": "logs",
  "windows-operational": "windows",
  "defender-and-policy": "antivirus",
  application: "apps",
};

export function categoryImage(id: string) {
  const name = artwork[id];
  return name ? `/categories/${name}.svg` : undefined;
}

// Keep category colors stable as users move from a card to its table rows.
const categoryTints: Record<string, string> = {
  apps: "artifacts",
  p2p: "catalog-rose",
  windows: "eventlogs",
  devices: "eventlogs",
  "cloud-storage": "eventlogs",
  browsers: "registry",
  sysmon: "registry",
  powershell: "registry",
  antivirus: "converter",
  autoruns: "converter",
  compound: "collections",
  system: "collections",
  "system-info": "collections",
  logs: "collections",
  "user-activity": "artifacts",
  "remote-access": "artifacts",
};

export function categoryTint(id: string) {
  return `var(--${categoryTints[artwork[id] ?? id] ?? "catalog-color"})`;
}
