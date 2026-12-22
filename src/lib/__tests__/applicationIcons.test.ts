import { existsSync, readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  applicationIcon,
  applicationIconForPath,
  referenceIcon,
  referenceImage,
} from "../applicationIcons";
import { categoryImage } from "../categoryArtwork";
import { buildDirectory } from "../dashboard";
import { loadAllTargets } from "../kapefiles";

describe("reference artwork", () => {
  const directory = buildDirectory();

  it("uses every shipped product image and supplies artwork for every category", () => {
    const products = new Set<string>();
    const sources = new Set<string>();
    for (const { url, category, artworkCategory } of directory) {
      const group = artworkCategory ?? category;
      expect(categoryImage(group), group).toBeDefined();
      const image = referenceIcon(url, group);
      expect(image, url).toBeDefined();
      if (image) {
        sources.add(image);
      }
      const product = applicationIconForPath(url);
      if (product) {
        products.add(product);
      }
    }
    const files = readdirSync("public/apps").filter((file) =>
      file.endsWith(".png")
    );
    expect([...products].toSorted()).toEqual(
      files.map((file) => `/apps/${file}`).toSorted()
    );
    for (const source of sources) {
      expect(existsSync(`public${source}`), source).toBe(true);
    }
  });

  it("distinguishes browser channels and uses task artwork for non-product targets", () => {
    for (const { slug, category } of loadAllTargets()) {
      expect(referenceIcon(`/artifact/${slug}`), slug).toBeDefined();
      if (category === "Browsers" && slug !== "browsercache") {
        expect(applicationIcon(slug), slug).toBeDefined();
      }
    }
    expect(applicationIcon("chromebeta")).not.toBe(applicationIcon("chrome"));
    expect(applicationIcon("chromeextensions")).toBe(applicationIcon("chrome"));
    expect(referenceIcon("/artifact/browsercache")).toBe(
      "/categories/storage.svg"
    );
    expect(referenceIcon("/registry/google-chrome")).toBe(
      applicationIcon("chrome")
    );
    expect(referenceIcon("/eventlogs/windows-defender/1116")).toBe(
      applicationIcon("windowsdefender")
    );
  });

  it("does not guess at product names in unknown URLs", () => {
    expect(referenceImage("/artifact/chrome", "artifacts")).toBe(
      "/apps/chrome.png"
    );
    expect(referenceImage("/registry/chrome", "registry")).toBe(
      "/sources/registry.svg"
    );
    expect(referenceImage("/artifact/chrome-extension", "artifacts")).toBe(
      "/sources/artifacts.svg"
    );
    expect(applicationIcon("../chrome")).toBeUndefined();
    expect(applicationIconForPath("/artifact/chrome/other")).toBeUndefined();
    expect(applicationIconForPath("/registry/constructor")).toBeUndefined();
  });
});
