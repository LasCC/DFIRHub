import { describe, expect, it } from "vitest";

import { buildArtifactQueries } from "../artifactQueries";
import { getTargetBySlug, loadAllTargets } from "../kapefiles";

function guideFor(slug: string) {
  const target = getTargetBySlug(slug);
  const guide = target && buildArtifactQueries(target);
  if (!guide) {
    throw new Error(`Missing artifact query for ${slug}`);
  }
  return guide;
}

function codeFor(slug: string, method: string) {
  return guideFor(slug).queries.find(({ id }) => id === method)?.code;
}

describe("artifact queries", () => {
  it("uses the current profile live and the selected image profile offline", () => {
    const guide = guideFor("1password");
    expect(guide.path).toBe(String.raw`%LOCALAPPDATA%\1Password\logs`);
    expect(guide.queries.map(({ id }) => id)).toEqual([
      "live",
      "collected",
      "robocopy",
      "verify",
    ]);
    expect(codeFor("1password", "live")).toContain(
      String.raw`(Join-Path $env:LOCALAPPDATA '1Password\logs') -Filter '*.log' -File -Force -Recurse`
    );
    expect(codeFor("1password", "collected")).toContain(
      String.raw`'E:\Users\Alice\AppData\Local\1Password\logs'`
    );
    expect(codeFor("1password", "robocopy")).toContain(
      String.raw`'D:\Evidence\Users\Alice\AppData\Local\1Password\logs' '*.log' /S /COPY:DAT`
    );
    expect(codeFor("1password", "verify")).toContain(
      "Get-FileHash -LiteralPath $source, $copy -Algorithm SHA256"
    );
  });

  it("expands wildcard directories separately from file filters", () => {
    expect(guideFor("chrome").path).toBe(
      String.raw`%LOCALAPPDATA%\Google\Chrome\User Data`
    );
    expect(codeFor("chrome", "live")).toContain("Get-Item -Path");
    expect(codeFor("chrome", "live")).toContain("-Filter 'History*'");
    expect(codeFor("chrome", "robocopy")).toBeUndefined();
    expect(guideFor("chrome").note).toContain("-wal");
    expect(codeFor("getscreen", "live")).toContain("$_.Name -match");
  });

  it("keeps literal dollar signs, drive roots and recursion rules", () => {
    expect(codeFor("recyclebin_infofiles", "live")).toContain(
      String.raw`'C:\$Recycle.Bin' -Filter '$I*'`
    );
    expect(codeFor("torrents", "collected")).toContain(
      String.raw`'E:\' -Filter '*.torrent' -File -Force -Recurse`
    );
    expect(codeFor("prefetch", "live")).not.toContain("-Recurse");
    expect(codeFor("prefetch", "robocopy")).not.toContain(" /S ");
  });

  it("exports an event channel live and uses its encoded file name offline", () => {
    expect(codeFor("eventlogs-rdp", "wevtutil")).toContain(
      "wevtutil epl 'Microsoft-Windows-TerminalServices-LocalSessionManager/Operational'"
    );
    expect(codeFor("eventlogs-rdp", "collected")).toContain(
      "LocalSessionManager%4Operational.evtx"
    );
  });

  it("uses offline guidance for locked files and NTFS metadata", () => {
    expect(guideFor("amcache").queries[0].id).toBe("collected");
    expect(codeFor("amcache", "collected")).toContain("'Amcache.hve'");
    expect(codeFor("registryhivessystem", "live")).toBeUndefined();
    expect(guideFor("mft").path).toBe(String.raw`C:\$MFT`);
    expect(guideFor("mft").queries).toHaveLength(1);
    expect(codeFor("mft", "collected")).toContain("Get-FileHash");
  });

  it("uses native examples for targets with paths and keeps pure collections separate", () => {
    for (const target of loadAllTargets()) {
      if (!target.entries.length) {
        expect(buildArtifactQueries(target)).toBeUndefined();
        continue;
      }
      const guide = guideFor(target.slug);
      expect(guide.path, target.slug).not.toMatch(/%user%/iu);
      if (guide.title !== "Folder pattern") {
        expect(guide.path, target.slug).not.toMatch(/[*?]/u);
      }
      expect(guide.queries.length).toBeGreaterThan(0);
      for (const query of guide.queries) {
        expect(query.code, target.slug).not.toMatch(
          /kape\.exe|%user%|regex:/iu
        );
      }
    }
  });
});
