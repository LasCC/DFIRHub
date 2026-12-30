import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { expect, it } from "vitest";

import { verifyFrameworkSources } from "../../../scripts/verify-framework-sources";
import { parseFramework } from "../frameworks";

it("checks each range and literal against the pinned Git object offline", ({
  onTestFinished,
}) => {
  const root = mkdtempSync(path.join(tmpdir(), "framework-sources-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, "example");
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.org",
        "-c",
        "commit.gpgSign=false",
        "-c",
        "core.hooksPath=/dev/null",
        ...args,
      ],
      { cwd: root, encoding: "utf-8" }
    ).trim();
  git("init", "--quiet", dir);
  const file = path.join(dir, "worker.txt");
  writeFileSync(file, "worker.log\r\npath = workerXlog\r\n");
  git("-C", dir, "add", "worker.txt");
  git("-C", dir, "commit", "-qm", "Reviewed version");
  const revision = git("-C", dir, "rev-parse", "HEAD");
  writeFileSync(file, "different\nworker.log\nthird line\n");
  git("-C", dir, "commit", "-qam", "Later version");

  const profile = (line: number, ...extra: string[]) =>
    parseFramework(
      "example.yaml",
      JSON.stringify({
        slug: "example",
        name: "Example",
        repo: "owner/example",
        revision,
        summary: "Check the log.",
        limits: "Logs can rotate.",
        findings: [
          {
            title: "Worker log",
            kind: "Log",
            platform: "Linux",
            scope: "Runtime",
            indicators: ["worker.log"],
            hunt: { input: "Worker logs", pattern: "worker[.]log" },
            match: { source: `worker.txt#L${line}`, text: "worker.log" },
            sources: ["worker.txt#L1-L2", "https://example.org/docs", ...extra],
            check: "Inspect the log.",
            caveat: "The path can change.",
          },
        ],
      })
    );

  expect(verifyFrameworkSources(root, [profile(1)])).toEqual({
    ranges: 1,
    matches: 1,
    external: 1,
    errors: [],
  });
  const invalid = profile(2, "worker.txt#L2-L3", "missing.txt#L1");
  expect(verifyFrameworkSources(root, [invalid]).errors).toEqual([
    "example#worker-log worker.txt#L2-L3: out of bounds (2 lines)",
    `example#worker-log missing.txt#L1: cannot read file at ${revision}`,
    'example#worker-log worker.txt#L2: missing literal "worker.log"',
  ]);
});
