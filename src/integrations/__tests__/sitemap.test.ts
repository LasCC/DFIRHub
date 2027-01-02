import { describe, expect, it } from "vitest";

import { eventLogPages } from "../../lib/families/eventLog";
import { evidencePages } from "../../lib/families/evidence";
import { frameworkPages } from "../../lib/families/framework";
import { artifactPages } from "../../lib/families/kape";
import { registryPages } from "../../lib/families/registry";
import { latestDate } from "../../lib/gitDates";
import { buildArticleJsonLd } from "../../lib/seo";
import { SITE_URL } from "../../lib/site";
import { serializePage } from "../sitemap";

describe("sitemap modification dates", () => {
  const evidence = evidencePages();

  it("uses the same modification instant for indexed articles and the sitemap", () => {
    const records = [
      ...artifactPages(),
      ...eventLogPages(),
      ...registryPages(),
      ...evidence,
      ...frameworkPages(),
    ];
    for (const {
      props: { page },
    } of records) {
      const item = serializePage({ url: SITE_URL + page.path });
      if (page.noindex) {
        expect(item, page.path).toBeUndefined();
        continue;
      }
      const article = buildArticleJsonLd(page, {
        about: "Test",
        description: "Test",
        headline: "Test",
        keywords: [],
        source: SITE_URL,
      });
      expect(item, page.path).toBeDefined();
      expect(item?.lastmod, page.path).toBe(
        article.dateModified
          ? new Date(article.dateModified).toISOString()
          : undefined
      );
      expect(article).not.toHaveProperty("datePublished");
    }
    expect(serializePage({ url: SITE_URL + "/404" })).toBeUndefined();
  });

  it("dates each platform index from its own evidence", () => {
    const platforms = Map.groupBy(evidence, ({ params }) => params.platform);
    for (const [platform, items] of platforms) {
      const newest = latestDate(items.map(({ props }) => props.page.modified));
      const index = serializePage({ url: SITE_URL + "/" + platform });
      expect(index?.lastmod, platform).toBe(
        newest ? new Date(newest).toISOString() : undefined
      );
    }
  });
});
