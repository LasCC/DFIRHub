import { describe, expect, it } from "vitest";

import { getArtifactEvidence } from "../artifactEvidence";
import { getArtifactInsight } from "../artifactInsights";
import { getTargetBySlug, loadAllTargets } from "../kapefiles";
import { buildArtifactDescription } from "../referenceSeo";
import { shortenWindowsPath } from "../windowsPath";

function artifact(slug: string) {
  const target = getTargetBySlug(slug);
  if (!target) {
    throw new Error("Missing KAPE target " + slug);
  }
  const evidence = getArtifactEvidence(target);
  const description = buildArtifactDescription(
    target,
    evidence,
    getArtifactInsight(slug)?.proves
  );
  return { description, evidence, target };
}

describe("Windows artifact summaries", () => {
  it.each([
    ["windowsfirewall", "pfirewall.*"],
    ["windowsserverdnsanddhcp", "netlogon.*"],
    ["virtualboxlogs", "VBox.log.*"],
    ["mssqlerrorlog", "ERRORLOG.*"],
  ])("preserves the full file mask for %s", (slug, mask) => {
    const { description, evidence } = artifact(slug);
    expect(evidence.keyFiles).toContain(mask);
    expect(description).toContain(mask);
  });

  it("lists exact log files before glob patterns", () => {
    expect(artifact("virtualboxlogs").evidence.keyFiles).toEqual([
      "VBox.log",
      "VBoxHardening.log",
      "VBox.log.*",
    ]);
  });

  it("keeps regex rules available to the collector without listing them as files", () => {
    const { target, evidence } = artifact("freshservice");
    expect(
      target.entries.some((entry) => entry.fileMask?.startsWith("regex:"))
    ).toBe(true);
    expect(evidence.keyFiles).toContain("freshservice_discovery.db");
    expect(artifact("vizor").evidence.keyFiles).toEqual([]);
  });

  it("preserves drive roots without changing drive-relative paths", () => {
    expect(shortenWindowsPath("C:\\")).toBe("C:\\");
    expect(shortenWindowsPath("d:\\*")).toBe("d:\\");
    expect(shortenWindowsPath("C:")).toBe("C:");
    expect(shortenWindowsPath("C:\\Windows\\")).toBe("%SystemRoot%");
    expect(artifact("virtualboxlogs").evidence.locations).toEqual(["C:\\"]);
    expect(artifact("bitmap").description).toContain("C:\\$Bitmap");
  });

  it("uses whole sentences for long descriptions and collection lists", () => {
    expect(artifact("aicodingagents").description).toContain("Claude Code");
    expect(artifact("cline").description).toContain(
      "api_conversation_history.json"
    );
    expect(artifact("filesystem").description).toContain("$MFT");
  });

  it("generates distinct snippets without damaged masks, clipped phrases or collector syntax", () => {
    const descriptions = new Set<string>();
    for (const { slug } of loadAllTargets()) {
      const { description, evidence } = artifact(slug);
      expect(description, slug).not.toMatch(
        /regex:|\.{2}|…|Free DFIR reference|this tkape file/iu
      );
      expect(evidence.keyFiles.join(" "), slug).not.toMatch(/regex:/iu);
      expect(description.split("(").length, slug).toBe(
        description.split(")").length
      );
      expect(descriptions.has(description.toLowerCase()), slug).toBe(false);
      descriptions.add(description.toLowerCase());
    }
  });
});
