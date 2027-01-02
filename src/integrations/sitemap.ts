import type { SitemapItem } from "@astrojs/sitemap";

import { eventLogPages, getSharedEventLogIds } from "../lib/families/eventLog";
import { evidencePages } from "../lib/families/evidence";
import { frameworkPages } from "../lib/families/framework";
import { artifactPages } from "../lib/families/kape";
import type { ReferencePage } from "../lib/families/page";
import { registryPages } from "../lib/families/registry";
import { lastModified, latestDate, recordDates } from "../lib/gitDates";
import {
  AI_FRAMEWORK_PATH,
  ARTIFACTS_PATH,
  categoryPath,
  COLLECTIONS_PATH,
  CONVERTER_PATH,
  DASHBOARD_PATH,
  EVENTLOG_INDEX_PATH,
  eventLogPath,
  HOME_PATH,
  REGISTRY_INDEX_PATH,
} from "../lib/routes";

type Metadata = Pick<ReferencePage, "noindex" | "modified">;

function indexPages() {
  const pages = new Map<string, Metadata>();
  function section(path: string, modified: string | undefined) {
    pages.set(path, {
      noindex: false,
      modified: latestDate([pages.get(path)?.modified, modified]),
    });
  }

  // Include a directory's own content and only the records listed there.
  section(
    HOME_PATH,
    lastModified([
      "src/pages/index.astro",
      "src/lib/homepage.ts",
      "src/components/home/QuestionIndex.astro",
      "src/components/home/ReferenceIndex.astro",
    ])
  );
  section(
    CONVERTER_PATH,
    lastModified([
      "src/pages/converter.astro",
      "src/components/converter/ConversionExample.astro",
      "src/lib/sigma/backends.ts",
    ])
  );
  section(
    DASHBOARD_PATH,
    lastModified([
      "src/pages/dashboard.astro",
      "src/lib/dashboard.ts",
      "src/lib/referenceIndex.ts",
    ])
  );
  section(
    AI_FRAMEWORK_PATH,
    lastModified(["src/pages/ai-framework/index.astro"])
  );
  section(ARTIFACTS_PATH, lastModified(["src/pages/artifacts.astro"]));
  section(COLLECTIONS_PATH, lastModified(["src/pages/collections.astro"]));
  section(
    EVENTLOG_INDEX_PATH,
    lastModified(["src/pages/eventlogs/index.astro"])
  );
  section(
    REGISTRY_INDEX_PATH,
    lastModified(["src/pages/registry/index.astro"])
  );

  function add(page: ReferencePage, ...sections: string[]) {
    pages.set(page.path, page);
    for (const key of [DASHBOARD_PATH, ...sections]) {
      section(key, page.modified);
    }
  }
  for (const {
    props: { page, target },
  } of artifactPages()) {
    add(page, ARTIFACTS_PATH, categoryPath(target.category));
    if (target.isCompound) {
      section(COLLECTIONS_PATH, page.modified);
    }
  }
  for (const {
    props: { page },
  } of eventLogPages()) {
    add(page, EVENTLOG_INDEX_PATH);
  }
  const comparisons = recordDates("src/lib/eventLogComparisons.ts");
  for (const [id, events] of getSharedEventLogIds()) {
    section(
      eventLogPath(String(id)),
      latestDate([
        comparisons.get(String(id)),
        ...events.map((event) => pages.get(eventLogPath(event.slug))?.modified),
      ])
    );
  }
  for (const {
    props: { page },
  } of registryPages()) {
    add(page, REGISTRY_INDEX_PATH);
  }
  for (const {
    params: { platform },
    props: { page },
  } of evidencePages()) {
    add(page, "/" + platform);
  }
  for (const {
    props: { page },
  } of frameworkPages()) {
    add(page, AI_FRAMEWORK_PATH);
  }
  return pages;
}

let pages: Map<string, Metadata> | undefined;

export function serializePage(item: SitemapItem): SitemapItem | undefined {
  const path = decodeURIComponent(new URL(item.url).pathname);
  pages ??= indexPages();
  const page = pages.get(path);
  if (page?.noindex || path === "/404") {
    return;
  }
  return page?.modified
    ? { ...item, lastmod: new Date(page.modified).toISOString() }
    : item;
}
