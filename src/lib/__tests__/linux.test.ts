import { existsSync, globSync, readFileSync } from "node:fs";

import { dump, load } from "js-yaml";
import { describe, expect, it } from "vitest";

import {
  getBrowseAction,
  getReferenceCopy,
} from "../../components/search/searchActions";
import { categoryImage } from "../categoryArtwork";
import { catalogEntries, parseEvidence } from "../evidence";
import { linuxPath } from "../routes";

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
  it("loads every Linux YAML file", () => {
    const files = globSync("src/content/linux/**/*.{yaml,yml}").map((file) =>
      file.replaceAll("\\", "/")
    );
    expect(
      linuxArtifacts.map(({ sourceFile }) => sourceFile).toSorted()
    ).toEqual(files.toSorted());
  });

  it("copies the primary path and opens searches in the Linux catalog", () => {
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

  it("links to every guide and provides distinct Live and Offline commands", () => {
    const linked = new Set(linuxArtifacts.flatMap((entry) => entry.related));
    for (const artifact of linuxArtifacts) {
      expect(linked.has(artifact.slug), artifact.slug).toBe(true);
      expect(artifact.offline.command, artifact.slug).toContain("./");
      expect(artifact.live?.command, artifact.slug).toBeTruthy();
      expect(artifact.live?.command, artifact.slug).not.toBe(
        artifact.offline.command
      );
      expect(
        existsSync(`public${categoryImage(artifact.category)}`),
        artifact.slug
      ).toBe(true);
    }
  });
});
