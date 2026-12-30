import type { SitemapItem } from "@astrojs/sitemap";

import { eventLogPages } from "../lib/families/eventLog";
import { evidencePages } from "../lib/families/evidence";
import { frameworkPages } from "../lib/families/framework";
import { artifactPages } from "../lib/families/kape";
import type { ReferencePage } from "../lib/families/page";
import { registryPages } from "../lib/families/registry";
import { lastModified } from "../lib/gitDates";
import { HOME_PATH } from "../lib/routes";

function indexPages(): Map<string, ReferencePage> {
  const pages = [
    ...artifactPages(),
    ...eventLogPages(),
    ...registryPages(),
    ...evidencePages(),
    ...frameworkPages(),
  ];
  return new Map(pages.map(({ props: { page } }) => [page.path, page]));
}

let pages: Map<string, ReferencePage> | undefined;

export function serializePage(item: SitemapItem): SitemapItem | undefined {
  const path = decodeURIComponent(new URL(item.url).pathname);
  if (path === HOME_PATH) {
    // IndexNow compares lastmod with the previous deploy, not the build time.
    const modified = lastModified([
      "src/pages/index.astro",
      "src/components/home",
      "src/lib/homepage.ts",
    ]);
    return modified
      ? { ...item, lastmod: new Date(modified).toISOString() }
      : item;
  }
  pages ??= indexPages();
  const page = pages.get(path);
  if (page?.noindex) {
    return;
  }
  return page?.modified
    ? { ...item, lastmod: new Date(page.modified).toISOString() }
    : item;
}
