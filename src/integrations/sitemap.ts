import type { SitemapItem } from "@astrojs/sitemap";

import { eventLogPages } from "../lib/families/eventLog";
import { artifactPages } from "../lib/families/kape";
import type { ReferencePage } from "../lib/families/page";
import { registryPages } from "../lib/families/registry";

function indexPages(): Map<string, ReferencePage> {
  const pages = [...artifactPages(), ...eventLogPages(), ...registryPages()];
  return new Map(pages.map(({ props: { page } }) => [page.path, page]));
}

let pages: Map<string, ReferencePage> | undefined;

export function serializePage(item: SitemapItem): SitemapItem | undefined {
  pages ??= indexPages();
  const page = pages.get(decodeURIComponent(new URL(item.url).pathname));
  if (page?.noindex) {
    return;
  }
  return page?.dates
    ? { ...item, lastmod: new Date(page.dates.modified).toISOString() }
    : item;
}
