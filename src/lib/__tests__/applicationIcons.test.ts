import { existsSync, readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { applicationIcon, referenceImage } from "../applicationIcons";
import { loadAllTargets } from "../kapefiles";

describe("application artwork", () => {
  it("only maps known artifact slugs to local, shipped icons", () => {
    const icons = loadAllTargets().flatMap(
      ({ slug }) => applicationIcon(slug) ?? []
    );
    const files = readdirSync("public/apps").filter((file) =>
      file.endsWith(".png")
    );
    expect(icons.toSorted()).toEqual(
      files.map((file) => `/apps/${file}`).toSorted()
    );
    for (const icon of icons) {
      expect(existsSync(`public${icon}`)).toBe(true);
    }
  });

  it("keeps the normal source image on other references", () => {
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
  });
});
