import { existsSync } from "node:fs";

import { dump } from "js-yaml";
import { describe, expect, it } from "vitest";

import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import { searchLookupIndex } from "../../components/search/lookupIndex";
import { referenceIcon } from "../applicationIcons";
import { buildDirectory } from "../dashboard";
import { frameworkPages } from "../families/framework";
import { evidenceIcon } from "../frameworkArtwork";
import { findingKinds, frameworks, kinds, parseFramework } from "../frameworks";
import { buildHomeSearchIndex } from "../homeSearch";
import { NAV_ITEMS } from "../navigation";
import { getSiteCounts, sectionCounts } from "../siteCounts";

const runKey = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;

describe("AI framework references", () => {
  const index = buildHomeSearchIndex();
  const rows = buildDirectory();
  const query = { ...initialQuery, type: "AI Framework" } as const;

  it("publishes one profile per project and counts findings by evidence type", () => {
    const urls = frameworks.map((p) => p.href).toSorted();
    expect(getSiteCounts().aiFrameworkCount).toBe(frameworks.length);
    expect(NAV_ITEMS.find((item) => item.key === "ai-framework")?.href).toBe(
      "/ai-framework"
    );
    expect(
      index
        .filter((item) => item.k === query.type)
        .map((item) => item.h)
        .toSorted()
    ).toEqual(urls);
    expect(
      filterDirectory(rows, query)
        .map((row) => row.url)
        .toSorted()
    ).toEqual(urls);
    const pages = frameworkPages();
    expect(pages.map(({ props }) => props.page.path).toSorted()).toEqual(urls);
    for (const { params, props } of pages) {
      expect(props.page.imagePath).toBe(`/og/ai-framework/${params.slug}.png`);
    }
    const findings = frameworks.flatMap((p) => p.findings);
    for (const kind of kinds) {
      expect(
        sectionCounts[`/ai-framework?category=${kind.toLowerCase()}`]
      ).toBe(findings.filter((f) => findingKinds(f).includes(kind)).length);
    }
  });

  it("uses distinct local artwork, three shortcuts per project and the security framework repositories", () => {
    const repos = frameworks.map((p) => p.repo);
    expect(repos).toEqual(
      expect.arrayContaining([
        "openhackai/OpenHack",
        "BitterSecurity/Decepticon",
        "vxcontrol/pentagi",
        "samugit83/redamon",
      ])
    );
    for (const removed of ["opencode", "openclaw", "codex", "hermes-agent"]) {
      expect(frameworks.some((p) => p.slug === removed)).toBe(false);
      expect(referenceIcon("/ai-framework/" + removed)).toBeUndefined();
    }
    const icons = [
      ...kinds.map(evidenceIcon),
      ...frameworks.map((p) => referenceIcon(p.href)),
    ];
    for (const kind of kinds) {
      expect(
        referenceIcon("/ai-framework?category=" + kind.toLowerCase(), kind)
      ).toBe(evidenceIcon(kind));
    }
    expect(new Set(icons).size).toBe(icons.length);
    for (const icon of icons) {
      expect(existsSync("public" + icon), icon).toBe(true);
    }
    for (const p of frameworks) {
      const links = p.findings.filter((f) => f.shortcut);
      expect(links, p.slug).toHaveLength(3);
      expect(new Set(links.map((f) => f.shortcut)).size).toBe(3);
    }
  });

  it.each([
    [runKey, "cyberstrikeai"],
    ["SystemUpdate schtasks", "cyberstrikeai"],
    ["__CSAI_PROBE_", "cyberstrikeai"],
    ["artex-health-check", "artex"],
    ["RDMNNOOP", "redamon"],
    ["pswxssctlpswxss", "pentest-swarm"],
    ["RedAmon-JsRecon/1.0", "redamon"],
    ["model_providers.cairn.wire_api", "cairn"],
    ["cs-mcp-transfer-", "cobalt-strike"],
    ["/tmp/artex-shell-*.sock", "artex"],
    ["X-OpenHack-Engagement", "openhack"],
  ])("finds %s in both search indexes", (q, slug) => {
    const url = `/ai-framework/${slug}`;
    expect(searchLookupIndex(index, q).map((item) => item.h)).toContain(url);
    expect(
      filterDirectory(rows, { ...query, q }).map((row) => row.url)
    ).toContain(url);
  });

  it("separates target activity from workers, controllers and deployment examples", () => {
    const find = (slug: string, ...tokens: string[]) =>
      frameworks
        .find((p) => p.slug === slug)
        ?.findings.find((f) =>
          tokens.every((token) => f.indicators.includes(token))
        );
    expect(
      find(
        "cyberstrikeai",
        runKey,
        `reg add ${runKey} /v SystemUpdate /t REG_SZ`
      )
    ).toMatchObject({
      kind: "Registry",
      registryAction: "Write",
      scope: "Target",
      platform: "Windows",
    });
    expect(
      find(
        "cyberstrikeai",
        'schtasks /create /tn "SystemUpdate"',
        "/sc onlogon /rl highest /f"
      )
    ).toMatchObject({
      kind: "Persistence",
      scope: "Target",
      platform: "Windows",
    });
    expect(
      find("pentagi", "pentagi-terminal-", "pentagi.tenant")
    ).toMatchObject({
      kind: "Process",
      scope: "Runtime",
      platform: "Container",
    });
    expect(find("pentagi", "PentAGI/1.0")).toMatchObject({
      kind: "Network",
      scope: "Controller",
    });
    expect(find("artex", "/etc/systemd/system/artex.service")).toBeUndefined();
    expect(find("pentagi", "/usr/local/bin/dind-cleanup")).toBeUndefined();
    expect(find("strix", "git/2.43.0")).toBeUndefined();
    expect(find("shannon", "Chrome/124.0.0.0")).toBeUndefined();
  });

  it("links each finding to its revision and pins supplemental GitHub code too", () => {
    for (const profile of frameworks) {
      const root = `https://github.com/${profile.repo}`;
      expect(profile.upstream).toBe(`${root}/tree/${profile.revision}`);
      for (const finding of profile.findings) {
        const links = finding.sources.filter(
          (url) => new URL(url).hostname === "github.com"
        );
        const anchor = `${profile.href}#${finding.id}`;
        expect(finding.indicators, anchor).toContain(finding.match.text);
        expect(finding.match.source, anchor).toMatch(/#L[1-9]\d*$/u);
        expect(finding.match.source, anchor).toContain(
          `${root}/blob/${profile.revision}/`
        );
        expect(
          links.some((url) =>
            url.startsWith(`${root}/blob/${profile.revision}/`)
          ),
          anchor
        ).toBe(true);
        for (const link of links) {
          expect(link, anchor).toMatch(
            /\/blob\/[a-f0-9]{40}\/.+#L[1-9]\d*(?:-L[1-9]\d*)?$/u
          );
        }
      }
    }
  });
});

describe("Framework source validation", () => {
  const finding = {
    title: "Worker log",
    kind: "Log",
    scope: "Runtime",
    platform: "Linux",
    indicators: ["worker.log"],
    hunt: { input: "Worker file events", pattern: "worker[.]log" },
    match: { text: "worker.log", source: "src/log.go#L12" },
    check: "Check the writing process.",
    caveat: "Logs can rotate.",
    sources: ["src/log.go#L12-L14"],
  };
  const profile = {
    name: "Example",
    slug: "example",
    repo: "owner/example",
    revision: "a".repeat(40),
    summary: "Check the log.",
    limits: "The path can change.",
    findings: [finding],
  };
  const parse = (overrides: Record<string, unknown>) =>
    parseFramework("example.yaml", dump({ ...profile, ...overrides }));

  it("keeps the query and its input together and quotes shell metacharacters", () => {
    const sample = (hunt: unknown) =>
      parse({ findings: [{ ...finding, hunt }] }).findings[0].hunt;
    expect(sample({ input: "Export", pattern: "worker's $log" })).toEqual({
      engine: "ripgrep",
      input: "Export",
      pattern: "worker's $log",
      query: "rg --no-config --crlf -n -e 'worker'\\''s $log' events.log",
    });
    expect(() => sample({ pattern: "worker" })).toThrow();
    expect(() => sample(undefined)).toThrow();
    expect(() => sample({ input: "Export", pattern: "one\ntwo" })).toThrow();
    const database = { input: "Copied DB", dialect: "SQLite" };
    expect(sample({ ...database, sql: "SELECT id FROM tasks;" })).toMatchObject(
      {
        engine: "SQLite",
        query: "SELECT id FROM tasks;",
      }
    );
    expect(() =>
      sample({ ...database, sql: "SELECT 1; DELETE FROM tasks;" })
    ).toThrow();
    expect(() =>
      parse({
        findings: [
          { ...finding, scope: "Target", basis: "Deployment example" },
        ],
      })
    ).toThrow(/deployment example/u);
  });

  it("requires a project line reference even alongside external docs", () => {
    const docs = "https://example.org/guide";
    const sample = (source: string) =>
      parse({ findings: [{ ...finding, sources: [source, docs] }] });
    expect(sample("src/log.go#L12").findings[0].sources).toEqual([
      `https://github.com/owner/example/blob/${profile.revision}/src/log.go#L12`,
      docs,
    ]);
    for (const source of [
      "https://example.org/other",
      "src/log.go",
      "src/log.go#L0",
      "src/log.go#L8-L4",
      "../log.go#L1",
    ]) {
      expect(() => sample(source), source).toThrow();
    }
  });

  it("requires a registry operation only for Windows registry findings", () => {
    const key = { ...finding, kind: "Registry", platform: "Windows" };
    expect(() => parse({ findings: [key] })).toThrow();
    expect(() =>
      parse({
        findings: [{ ...key, platform: "Linux", registryAction: "Read" }],
      })
    ).toThrow();
    expect(() =>
      parse({ findings: [{ ...finding, registryAction: "Read" }] })
    ).toThrow();
  });

  it("keeps the exact source match inside its cited file and line range", () => {
    const sample = (source: string, text = "worker.log") =>
      parse({ findings: [{ ...finding, match: { text, source } }] });
    expect(sample("src/log.go#L14").findings[0].match.text).toBe("worker.log");
    expect(() => sample("src/log.go#L13", "server.log")).toThrow();
    for (const source of [
      "src/log.go#L11",
      "src/log.go#L15",
      "src/log.go#L12-L14",
      "other.go#L12",
    ]) {
      expect(() => sample(source), source).toThrow();
    }
  });

  it("rejects moving revisions, mismatched slugs and colliding finding links", () => {
    expect(() => parse({ revision: "main" })).toThrow();
    expect(() => parse({ slug: "other" })).toThrow();
    expect(() =>
      parse({ findings: [finding, { ...finding, title: "Worker-log!" }] })
    ).toThrow();
  });
});
