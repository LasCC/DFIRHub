import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  fileDates,
  importedDates,
  lastModified,
  latestDate,
  recordDates,
} from "../gitDates";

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
  it("dates YAML files and editorial records independently of shared template edits", () => {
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
    commit(repo, first, {
      "catalog/a.yaml": "a",
      "catalog/b.yaml": "b",
      [file]: source,
    });
    const trimmed = source.replace('    tip: "old tip",\n', "");
    commit(repo, second, { "catalog/b.yaml": "b2", [file]: trimmed });
    commit(repo, third, {
      "templates/[slug].astro": "layout",
      [file]: trimmed.replace('"old"', '"new"'),
    });

    const dates = fileDates(repo, "catalog");
    expect(dates.get("catalog/a.yaml")).toBe(first);
    expect(dates.get("catalog/b.yaml")).toBe(second);
    expect(lastModified(["templates/[slug].astro"], repo)).toBe(third);
    expect(lastModified(["absent"], repo)).toBeUndefined();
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
});
