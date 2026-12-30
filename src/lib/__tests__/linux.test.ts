import { existsSync, globSync, readFileSync } from "node:fs";

import { dump, load } from "js-yaml";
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
import { categoryImage } from "../categoryArtwork";
import { buildDirectory } from "../dashboard";
import { catalogEntries, parseEvidence, relatedLinks } from "../evidence";
import { evidencePages } from "../families/evidence";
import { getHomepageData } from "../homepage";
import { buildHomeSearchIndex } from "../homeSearch";
import { NAV_ITEMS } from "../navigation";
import { RESULT_KINDS } from "../references";
import { linuxPath, LINUX_INDEX_PATH } from "../routes";
import { getSiteCounts } from "../siteCounts";

const linuxArtifacts = catalogEntries("linux");

describe("Linux YAML", () => {
  const { sourceFile } = linuxArtifacts[0];
  const example = load(readFileSync(sourceFile, "utf-8")) as {
    live: { command: string };
    slug: string;
  };
  const parseLinuxArtifacts = (files: Record<string, string>) =>
    parseEvidence(
      Object.fromEntries(
        Object.entries(files).map(([name, value]) => [
          name.startsWith("src/") ? name : `src/content/linux/${name}`,
          value,
        ])
      )
    );
  const file = (slug: string, related: string[], order?: number) =>
    dump({ ...example, slug, related, order });

  it("uses explicit order first and breaks ties by slug, regardless of discovery order", () => {
    const records = parseLinuxArtifacts({
      "network/b.yaml": file("b", ["a"]),
      "shell/c.yaml": file("c", ["b"], 10),
      "shell/a.yaml": file("a", ["c"]),
    });
    expect(records.map(({ slug }) => slug)).toEqual(["c", "a", "b"]);
  });

  it("keeps literal shell syntax, indentation and line breaks", () => {
    const ssh = linuxArtifacts.find(({ slug }) => slug === "ssh-logins");
    expect(ssh?.offline.command).toBe(
      String.raw`grep -E 'sshd(-session)?\[' ./auth.log`
    );
    const firefox = linuxArtifacts.find(
      ({ slug }) => slug === "firefox-history"
    );
    expect(firefox?.live?.command).toContain('\n  if [ -d "$root" ]');
    expect(firefox?.live?.command).toMatch(/\ndone$/u);
  });

  it("only preloads concrete paths for variables in the Live command", () => {
    const record = linuxArtifacts.find(({ slug }) => slug === "opencode-logs");
    if (!record) {
      throw new Error("Missing OpenCode logs");
    }
    expect(record.livePaths).toEqual({
      LOG_DIR: "~/.local/share/opencode/log",
    });
    expect(
      linuxArtifacts.find(({ slug }) => slug === "opencode-sessions")?.livePaths
    ).toEqual({ DATA_DIR: "~/.local/share/opencode" });
    expect(
      linuxArtifacts.find(({ slug }) => slug === "process-status")?.livePaths
    ).toBeUndefined();
    const data = load(readFileSync(record.sourceFile, "utf-8")) as object;
    for (const livePaths of [
      { LOG_DIR: "/var/log/*.log" },
      { LOG_DIR: "/<project>/logs" },
      { OTHER_DIR: "/var/log" },
    ]) {
      expect(() =>
        parseLinuxArtifacts({
          "agents/opencode-logs.yaml": dump({ ...data, livePaths }),
        })
      ).toThrow(/livePaths/u);
    }
  });

  it("reports the file and field for invalid content", () => {
    const invalid = dump({
      ...example,
      live: { ...example.live, command: " " },
    });
    expect(() => parseLinuxArtifacts({ [sourceFile]: invalid })).toThrow(
      /\.yaml[\s\S]*live\.command/u
    );
    expect(() =>
      parseLinuxArtifacts({ [sourceFile]: dump({ ...example, typo: 1 }) })
    ).toThrow(/typo/u);
    expect(() =>
      parseLinuxArtifacts({ [sourceFile]: "slug: a\nslug: b" })
    ).toThrow(/duplicat/iu);
    expect(() => parseLinuxArtifacts({})).toThrow(/No artifacts/u);
  });

  it("rejects ambiguous routes and broken links", () => {
    const source = readFileSync(sourceFile, "utf-8");
    expect(() => parseLinuxArtifacts({ "other.yaml": source })).toThrow(
      /filename/u
    );
    expect(() =>
      parseLinuxArtifacts({
        [sourceFile]: source,
        [`other/${example.slug}.yaml`]: source,
      })
    ).toThrow(/duplicate slug/u);
    for (const related of [["missing"], ["a"], ["b", "b"]]) {
      expect(() =>
        parseLinuxArtifacts({
          "a.yaml": file("a", related),
          "b.yaml": file("b", ["a"]),
        })
      ).toThrow(/a.yaml: invalid related/u);
    }
  });
});

describe("Linux forensic references", () => {
  const pages = evidencePages().filter(
    ({ params }) => params.platform === "linux"
  );
  const index = buildHomeSearchIndex();
  const rows = buildDirectory();

  it("publishes one searchable route per record without adding KAPE targets", () => {
    const paths = pages.map(({ props }) => props.page.path).toSorted();
    const files = globSync("src/content/linux/**/*.{yaml,yml}").map((file) =>
      file.replaceAll("\\", "/")
    );
    expect(
      linuxArtifacts.map(({ sourceFile }) => sourceFile).toSorted()
    ).toEqual(files.toSorted());
    expect(paths).toHaveLength(files.length);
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
    for (const artifact of linuxArtifacts) {
      expect(artifact.summary.trim()).toBeTruthy();
      expect(
        artifact.fields.every(({ name, meaning }) => name && meaning)
      ).toBe(true);
      expect(artifact.sources.every(({ label }) => label?.trim())).toBe(true);
      if (!artifact.live) {
        throw new Error(`Missing live example for ${artifact.name}`);
      }
      for (const query of [artifact.offline, artifact.live]) {
        expect(Object.values(query).every((part) => part.trim())).toBe(true);
      }
      expect(new Set(artifact.related).size).toBe(artifact.related.length);
      expect(
        linuxArtifacts.some((source) => source.related.includes(artifact.slug))
      ).toBe(true);
      expect(artifact.slug).toMatch(/^[a-z0-9-]+$/u);
      expect(artifact.related).not.toContain(artifact.slug);
      expect(relatedLinks(artifact)).toHaveLength(artifact.related.length);
      expect(artifact.sources.length).toBeGreaterThan(1);
      expect(
        artifact.sources.every(({ url }) => new URL(url).protocol === "https:")
      ).toBe(true);
      expect(artifact.fields.length).toBeGreaterThan(0);
      expect(artifact.limit).toBeTruthy();
      expect(artifact.locations.length).toBeGreaterThan(0);
      expect(
        artifact.locations.every(({ locator }) => /^(?:~)?\//u.test(locator))
      ).toBe(true);
      expect(artifact.offline.command).toContain("./");
      expect(artifact.live.command).not.toBe(artifact.offline.command);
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
