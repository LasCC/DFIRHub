import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { serializePage } from "../../integrations/sitemap";
import { eventLogPages } from "../families/eventLog";
import { evidencePages } from "../families/evidence";
import { frameworkPages } from "../families/framework";
import { artifactPages } from "../families/kape";
import { registryPages } from "../families/registry";
import {
  fileDates,
  importedDates,
  lastModified,
  latestDate,
  recordDates,
} from "../gitDates";
import { buildArticleJsonLd } from "../seo";
import { SITE_URL } from "../site";

const first = "2024-01-02T10:00:00+01:00";
const second = "2024-02-02T10:00:00+01:00";
const third = "2024-03-02T10:00:00+01:00";
const temporary: string[] = [];

function git(cwd: string, args: string[], date?: string) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf-8",
    env: {
      PATH: process.env.PATH,
      GIT_CONFIG_GLOBAL: path.join(cwd, ".git", "test-config"),
      GIT_AUTHOR_NAME: "Fixture",
      GIT_AUTHOR_EMAIL: "fixture@example.invalid",
      GIT_COMMITTER_NAME: "Fixture",
      GIT_COMMITTER_EMAIL: "fixture@example.invalid",
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    },
  }).trim();
}

function fixture() {
  const repo = mkdtempSync(path.join(tmpdir(), "dfirhub-dates-"));
  temporary.push(repo);
  git(repo, ["init", "-q"]);
  return repo;
}

function commit(repo: string, date: string, files: Record<string, string>) {
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(repo, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  if (Object.keys(files).length) {
    git(repo, ["add", "--", ...Object.keys(files)]);
  }
  git(repo, ["commit", "-qm", "Fixture"], date);
}

afterEach(() => {
  for (const repo of temporary.splice(0)) {
    rmSync(repo, { recursive: true, force: true });
  }
});

describe("reference modification dates", () => {
  it("isolates YAML changes from shared templates and unrelated records", () => {
    const repo = fixture();
    commit(repo, first, { "catalog/a.yaml": "a", "catalog/b.yaml": "b" });
    commit(repo, second, { "catalog/b.yaml": "b2" });
    commit(repo, third, { "templates/[slug].astro": "layout" });
    const dates = fileDates(repo, "catalog");
    expect(dates.get("catalog/a.yaml")).toBe(first);
    expect(dates.get("catalog/b.yaml")).toBe(second);
    expect(lastModified(["templates/[slug].astro"], repo)).toBe(third);
    expect(lastModified(["absent"], repo)).toBeUndefined();
  });

  it("tracks a deleted field, shared text and quoted slugs independently", () => {
    const repo = fixture();
    const file = "notes.ts";
    const source = [
      'const SHARED = "old";',
      "const INSIGHTS = {",
      '  "channel/10": {',
      '    answer: "unchanged",',
      '    tip: "old tip",',
      "  },",
      "  second: { answer: SHARED },",
      '  third: { answer: "same" },',
      '  10_000: "network connected",',
      "};",
    ].join("\n");
    commit(repo, first, { [file]: source });
    const trimmed = source.replace('    tip: "old tip",\n', "");
    commit(repo, second, { [file]: trimmed });
    commit(repo, third, { [file]: trimmed.replace('"old"', '"new"') });
    expect(recordDates(file, repo)).toEqual(
      new Map([
        ["channel/10", second],
        ["second", third],
        ["third", first],
        ["10000", first],
      ])
    );
  });

  it("dates upstream records by the pin that changed each one", () => {
    const repo = fixture();
    const upstream = path.join(repo, "upstream");
    mkdirSync(upstream);
    git(upstream, ["init", "-q"]);
    const pin = (date: string) => {
      const id = git(upstream, ["rev-parse", "HEAD"]);
      git(repo, [
        "update-index",
        "--add",
        "--cacheinfo",
        "160000," + id + ",upstream",
      ]);
      commit(repo, date, {});
    };
    commit(upstream, first, {
      "maps/one.map": "one",
      "maps/two.map": "two",
      batch: '[["one","a"],["two","b"]]',
    });
    pin(second);
    commit(upstream, second, {
      "maps/two.map": "changed",
      batch: '[["one","b"],["two","b"]]',
    });
    pin(third);
    const maps = importedDates("upstream", "maps", repo);
    expect(maps.get("maps/one.map")).toBe(second);
    expect(maps.get("maps/two.map")).toBe(third);
    const batch = recordDates("batch", repo, {
      directory: "upstream",
      records: (source) => new Map(JSON.parse(source)),
    });
    expect(batch.get("one")).toBe(third);
    expect(batch.get("two")).toBe(second);
  });

  it("omits unverified history and compares dates as instants", () => {
    const repo = fixture();
    commit(repo, first, { "catalog/a.yaml": "a" });
    const head = git(repo, ["rev-parse", "HEAD"]);
    writeFileSync(path.join(repo, ".git", "shallow"), head + "\n");
    expect(fileDates(repo, "catalog").size).toBe(0);
    expect(lastModified(["catalog/a.yaml"], repo)).toBeUndefined();
    expect(latestDate([undefined])).toBeUndefined();
    expect(latestDate(["2024-01-02T11:00:00+03:00", undefined, first])).toBe(
      first
    );
  });

  it("uses the same modification instant for indexed articles and the sitemap", () => {
    const records = [
      ...artifactPages(),
      ...eventLogPages(),
      ...registryPages(),
      ...evidencePages(),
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
    const records = evidencePages();
    const platforms = Map.groupBy(records, ({ params }) => params.platform);
    for (const [platform, items] of platforms) {
      const newest = latestDate(items.map(({ props }) => props.page.modified));
      const index = serializePage({ url: SITE_URL + "/" + platform });
      expect(index?.lastmod, platform).toBe(
        newest ? new Date(newest).toISOString() : undefined
      );
    }
  });
});
