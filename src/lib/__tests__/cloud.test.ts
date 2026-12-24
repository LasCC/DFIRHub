import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

import { dump, load } from "js-yaml";
import { describe, expect, it } from "vitest";

import { catalogEntries, cloudProviders, parseEvidence } from "../evidence";
import type { EvidenceArtifact } from "../evidence";

const entries = catalogEntries("cloud");
const folder = "public/samples/cloud";

// Only pass the published filter and its named inputs to jq. Never evaluate
// a shell command from a content file in the test runner.
const command =
  /^jq (?<flags>-R?c(?: --slurpfile [a-z]+ [a-z0-9-]+\.json)*) '(?<filter>[^']+)' (?<input>[a-z0-9.-]+)$/u;

function argumentsFor({ offline, samples, slug }: EvidenceArtifact) {
  const parts = command.exec(offline.command)?.groups;
  if (!parts) {
    throw new Error(`${slug}: unexpected jq command`);
  }
  const { flags, filter, input } = parts;
  const options = flags.split(" ");
  const files = options.filter((option) => option.endsWith(".json"));
  expect([...files, input].toSorted(), slug).toEqual(samples?.toSorted());
  return [...options, filter, input];
}

describe("Cloud exports", () => {
  it("maps every provider and download to a published offline query", () => {
    const files = new Set<string>();
    for (const entry of entries) {
      expect(entry.live).toBeUndefined();
      expect(entry.provider?.id).toBe(entry.sourceFile.split("/")[3]);
      argumentsFor(entry);
      for (const file of entry.samples ?? []) {
        files.add(file);
      }
    }
    expect(new Set(entries.map((entry) => entry.provider?.id))).toEqual(
      new Set(cloudProviders.keys())
    );
    expect([...files].toSorted()).toEqual(readdirSync(folder).toSorted());
  });

  it("rejects unknown providers, unsafe filenames and live commands", () => {
    const { sourceFile, slug } = entries[0];
    const record = load(readFileSync(sourceFile, "utf-8")) as Record<
      string,
      unknown
    >;
    const source = dump(record);
    expect(() =>
      parseEvidence({ [`src/content/cloud/unknown/${slug}.yaml`]: source })
    ).toThrow(/unknown cloud provider/u);
    for (const change of [
      { samples: ["../example.json"] },
      { samples: [] },
      { live: record.offline },
    ]) {
      expect(() =>
        parseEvidence({ [sourceFile]: dump({ ...record, ...change }) })
      ).toThrow(/samples|live/u);
    }
  });

  it.runIf(spawnSync("jq", ["--version"]).status === 0)(
    "extracts evidence from every synthetic export with jq",
    () => {
      const outputs = new Map<string, unknown[]>();
      for (const entry of entries) {
        const output = execFileSync("jq", argumentsFor(entry), {
          cwd: folder,
          encoding: "utf-8",
        });
        expect(output, entry.slug).not.toContain("sample-redacted");
        const rows = output
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line));
        expect(rows.length, entry.slug).toBeGreaterThan(0);
        outputs.set(entry.slug, rows);
      }
      expect(outputs.get("aws-sts")).toMatchObject([
        { issued: "synthetic-key-ref-1" },
        { issued: null, errorCode: "AccessDenied" },
      ]);
      expect(outputs.get("azure-blob")).toMatchObject([
        { StatusCode: "206" },
        { StatusCode: "403", RequesterObjectId: null },
      ]);
      expect(outputs.get("gcp-perimeter")).toMatchObject([
        { dryRun: false },
        { dryRun: true },
        { dryRun: null },
      ]);
      expect(outputs.get("snowflake-access")).toMatchObject([
        { mapped: true, objects: ["LAB.PUBLIC.TEST"] },
        { mapped: false, objects: [] },
      ]);
    }
  );
});
