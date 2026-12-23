import { existsSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import { searchLookupIndex } from "../../components/search/lookupIndex";
import {
  getBrowseAction,
  getReferenceCopy,
} from "../../components/search/searchActions";
import { linuxArtifacts } from "../../content/linux";
import { categoryImage } from "../categoryArtwork";
import { buildDirectory } from "../dashboard";
import { linuxPages } from "../families/linux";
import { getHomepageData } from "../homepage";
import { buildHomeSearchIndex } from "../homeSearch";
import { NAV_ITEMS } from "../navigation";
import { RESULT_KINDS } from "../references";
import { linuxPath, LINUX_INDEX_PATH } from "../routes";
import { getSiteCounts } from "../siteCounts";

describe("Linux forensic references", () => {
  const pages = linuxPages();
  const index = buildHomeSearchIndex();
  const rows = buildDirectory();

  it("publishes one searchable route per record without adding KAPE targets", () => {
    const paths = pages.map(({ props }) => props.page.path).toSorted();
    expect(paths).toHaveLength(32);
    expect(new Set(paths).size).toBe(paths.length);
    expect(getSiteCounts().linuxCount).toBe(paths.length);
    expect(
      index
        .filter(({ k }) => k === "Linux")
        .map(({ h }) => h)
        .toSorted()
    ).toEqual(paths);
    expect(
      filterDirectory(rows, { ...initialQuery, type: "Linux" })
        .map(({ url }) => url)
        .toSorted()
    ).toEqual(paths);
    for (const {
      props: { artifact, page },
    } of pages) {
      expect(page.path).toBe(linuxPath(artifact.slug));
      expect(page.link?.name).toBe(artifact.name);
      expect(page.imagePath).toBe(`/og/linux/${artifact.slug}.png`);
      expect(page.noindex).toBe(false);
    }
  });

  it("preserves primary paths and matches alternate locations and Linux fields", () => {
    for (const [term, slug] of [
      ["/var/log/secure", "ssh-logins"],
      ["/var/log/wtmp.db", "wtmpdb"],
      ["transaction_history.sqlite", "dnf-history"],
      ["moz_historyvisits", "firefox-history"],
      ["/.config/mozilla/firefox", "firefox-history"],
      ["/.mozilla/firefox", "firefox-history"],
      ["sshd_config.d", "ssh-policy"],
      ["rc.local", "sysv-init"],
      ["auid", "linux-audit"],
      ["_boot_id", "systemd-journal"],
      ["randomizeddelaysec", "systemd-timers"],
    ]) {
      const expected = linuxPath(slug);
      expect(
        searchLookupIndex(index, term).some((item) => item.h === expected)
      ).toBe(true);
      expect(
        filterDirectory(rows, { ...initialQuery, type: "Linux", q: term }).some(
          (item) => item.url === expected
        )
      ).toBe(true);
    }
    const hit = {
      kind: "Linux" as const,
      title: "systemd journal",
      category: "Logs and execution",
      url: linuxPath("systemd-journal"),
      location: "/var/log/journal/",
    };
    expect(getReferenceCopy(hit).value).toBe(hit.location);
    expect(getBrowseAction("sudo", "Linux").href).toBe("/linux?q=sudo");
  });

  it("resolves every cross-link and includes evidence limits, sources and both query modes", () => {
    const slugs = new Set(linuxArtifacts.map(({ slug }) => slug));
    for (const artifact of linuxArtifacts) {
      expect(artifact.summary.trim()).toBeTruthy();
      expect(artifact.fields.every(([key, text]) => key && text)).toBe(true);
      expect(artifact.sources.every(({ label }) => label?.trim())).toBe(true);
      for (const query of [artifact.offline, artifact.live]) {
        expect(query.every((part) => part.trim())).toBe(true);
      }
      expect(new Set(artifact.related).size).toBe(artifact.related.length);
      expect(
        linuxArtifacts.some((source) => source.related.includes(artifact.slug))
      ).toBe(true);
      expect(artifact.slug).toMatch(/^[a-z0-9-]+$/u);
      expect(artifact.related).not.toContain(artifact.slug);
      expect(artifact.related.every((slug) => slugs.has(slug))).toBe(true);
      expect(artifact.sources.length).toBeGreaterThan(1);
      expect(
        artifact.sources.every(({ url }) => new URL(url).protocol === "https:")
      ).toBe(true);
      expect(artifact.fields.length).toBeGreaterThan(0);
      expect(artifact.limit).toBeTruthy();
      expect(artifact.paths.length).toBeGreaterThan(0);
      expect(artifact.paths.every(([path]) => /^(?:~)?\//u.test(path))).toBe(
        true
      );
      expect(artifact.offline[1]).toContain("./");
      expect(artifact.live[1]).not.toBe(artifact.offline[1]);
      expect(existsSync(`public${categoryImage(artifact.category)}`)).toBe(
        true
      );
      expect(existsSync(`public${categoryImage(artifact.icon)}`)).toBe(true);
    }
  });

  it("connects the landing guide and a unique navigation shortcut to Linux", () => {
    const linux = NAV_ITEMS.find(({ key }) => key === RESULT_KINDS.Linux.nav);
    expect(linux?.href).toBe(LINUX_INDEX_PATH);
    expect(
      NAV_ITEMS.filter((item) => item.shortcut === linux?.shortcut)
    ).toHaveLength(1);
    expect(existsSync("public/sources/linux.svg")).toBe(true);
    const links = getHomepageData()
      .questions.flatMap((q) => q.links)
      .filter((link) => link.source === "linux");
    expect(links.length).toBeGreaterThan(0);
    for (const { href } of links) {
      expect(pages.some(({ props }) => props.page.path === href)).toBe(true);
    }
  });
});
