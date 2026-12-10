import { describe, expect, it } from "vitest";

import { loadRegistryArtifacts } from "../registry";
import { getRegistryInsight } from "../registryInsights";

const artifacts = loadRegistryArtifacts();
const slugs = new Set(artifacts.map((artifact) => artifact.slug));

describe("registry insights", () => {
  it("covers every registry artifact", () => {
    const missing = artifacts
      .filter((artifact) => !getRegistryInsight(artifact.slug))
      .map((artifact) => artifact.slug);
    expect(missing).toEqual([]);
  });

  it("links only to other registry artifacts", () => {
    const broken = artifacts.flatMap((artifact) =>
      (getRegistryInsight(artifact.slug)?.related ?? [])
        .filter((slug) => !slugs.has(slug) || slug === artifact.slug)
        .map((slug) => `${artifact.slug} -> ${slug}`)
    );
    expect(broken).toEqual([]);
  });

  it("gives an answer and something to check", () => {
    for (const artifact of artifacts) {
      const insight = getRegistryInsight(artifact.slug);
      expect(insight?.answer.length, artifact.slug).toBeGreaterThan(20);
      expect(insight?.check.length, artifact.slug).toBeGreaterThan(0);
    }
  });
});
