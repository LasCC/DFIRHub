import { loadEventLogEvents } from "@/lib/eventlogs";
import { catalogEntries } from "@/lib/evidence";
import { findingKinds, frameworks, kinds } from "@/lib/frameworks";
import { loadAllTargets } from "@/lib/kapefiles";
import { NAV_ITEMS } from "@/lib/navigation";
import type { NavShortcut } from "@/lib/navigation";
import { loadRegistryArtifacts } from "@/lib/registry";
import { artifactPath, catalogCategoryPath } from "@/lib/routes";
import { createSlug } from "@/lib/slug";

import { catalogCategories } from "../artifacts/catalog";
import type { CatalogId } from "../artifacts/catalogHighlights";
import { collectionRows } from "../artifacts/collectionRow";

function entriesFor(key: CatalogId): { category: string }[] {
  switch (key) {
    case "artifacts": {
      return loadAllTargets();
    }
    case "registry": {
      return loadRegistryArtifacts();
    }
    case "eventlogs": {
      return loadEventLogEvents();
    }
    default: {
      return catalogEntries(key);
    }
  }
}

function sectionsFor({ key, href }: Pick<NavShortcut, "key" | "href">) {
  switch (key) {
    case "collections": {
      return collectionRows.map(({ slug, topic, targetCount }) => ({
        name: topic,
        path: artifactPath(slug),
        count: targetCount,
      }));
    }
    case "ai-framework": {
      // A finding can belong to more than one evidence type.
      const findings = frameworks.flatMap((p) =>
        p.findings.flatMap(findingKinds)
      );
      const byKind = Map.groupBy(findings, (kind) => kind);
      return kinds.map((name) => ({
        name,
        path: catalogCategoryPath(href, createSlug(name)),
        count: byKind.get(name)?.length ?? 0,
      }));
    }
    case "converter":
    case "home":
    case "dashboard": {
      return [];
    }
    default: {
      return catalogCategories(key, entriesFor(key)).map(
        ({ id, label, items }) => ({
          name: label,
          path: catalogCategoryPath(href, id),
          count: items.length,
        })
      );
    }
  }
}

// Build the complete navigation once, without preparing the full catalog cards.
export const librarySections = new Map(
  NAV_ITEMS.map((item) => [item.key, sectionsFor(item)])
);
