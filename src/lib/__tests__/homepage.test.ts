import { describe, expect, it } from "vitest";

import { searchLookupIndex } from "../../components/search/lookupIndex";
import { getHomepageData } from "../homepage";
import { buildHomeSearchIndex } from "../homeSearch";
import {
  AI_FRAMEWORK_PATH,
  ARTIFACTS_PATH,
  CLOUD_PATH,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  LINUX_INDEX_PATH,
  REGISTRY_INDEX_PATH,
} from "../routes";

describe("Featured artifacts", () => {
  const { topics } = getHomepageData();
  const index = buildHomeSearchIndex();
  const published = new Set(index.map((item) => item.h));

  it("only sends readers to existing catalogs or references", () => {
    expect(new Set(topics.map((topic) => topic.id)).size).toBe(topics.length);
    for (const { href, links } of topics) {
      expect([
        AI_FRAMEWORK_PATH,
        ARTIFACTS_PATH,
        CLOUD_PATH,
        CONTAINERS_PATH,
        KUBERNETES_PATH,
        LINUX_INDEX_PATH,
        REGISTRY_INDEX_PATH,
        links[0].href,
      ]).toContain(href);
      expect(links).toHaveLength(4);
      expect(new Set(links.map((link) => link.href)).size).toBe(links.length);
      for (const link of links) {
        expect(published.has(link.href), link.href).toBe(true);
      }
    }
  });

  it("finds a suggested artifact for every example shown in the search bar", () => {
    for (const { example, links } of topics) {
      if (example) {
        const [result] = searchLookupIndex(index, example.toLowerCase());
        expect(
          links.map((link) => link.href),
          example
        ).toContain(result?.h);
      }
    }
  });
});
