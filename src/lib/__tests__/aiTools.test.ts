import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { devNull } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import { searchLookupIndex } from "../../components/search/lookupIndex";
import { AI_TOOLS, aiTools } from "../aiTools";
import { applicationIconForPath } from "../applicationIcons";
import { getArtifactInsight } from "../artifactInsights";
import { buildDirectory } from "../dashboard";
import { catalogEntries } from "../evidence";
import { buildHomeSearchIndex } from "../homeSearch";
import {
  findTargetByReference,
  getTargetsByCategory,
  LOCAL_TARGETS,
  targetSourcePath,
} from "../kapefiles";
import { KAPEFILES_DIRECTORY } from "../kapeSource";
import { windowsToolByLinux } from "../platformTools";
import { categoryPath } from "../routes";

const linux = new Map(catalogEntries("linux").map((item) => [item.slug, item]));

describe("AI tools", () => {
  it("uses a product icon for each client in both catalogs", () => {
    for (const [slug, tool] of aiTools) {
      const icon = `/apps/${slug}.png`;
      expect(applicationIconForPath(`/artifact/${slug}`)).toBe(icon);
      for (const id of tool.linux) {
        expect(applicationIconForPath(`/linux/${id}`), id).toBe(icon);
      }
    }
    expect(applicationIconForPath("/linux/open-webui")).toBe(
      "/apps/openwebui.png"
    );
    expect(applicationIconForPath("/linux/agent-tool-events")).toBe(
      "/apps/opentelemetry.png"
    );
  });

  it("preserves file sources and cross-links for Windows AI tools", () => {
    const targets = getTargetsByCategory(AI_TOOLS);
    expect(categoryPath(AI_TOOLS)).toBe("/category/ai-tools");
    expect(targets.map(({ slug }) => slug).toSorted()).toEqual(
      [...aiTools.keys()].toSorted()
    );
    for (const target of targets) {
      const { slug, sourceFolder } = target;
      const local = sourceFolder === LOCAL_TARGETS;
      const source = targetSourcePath(target);
      expect(
        existsSync(local ? source : path.join(KAPEFILES_DIRECTORY, source)),
        source
      ).toBe(true);
      expect(findTargetByReference(target.sourceFile)).toBe(target);
      expect(target.entries.length, slug).toBeGreaterThan(0);
      const insight = getArtifactInsight(slug);
      expect(insight?.tip, slug).toBeTruthy();
      expect(insight?.references?.length, slug).toBeGreaterThanOrEqual(2);
      for (const id of aiTools.get(slug)?.linux ?? []) {
        expect(linux.has(id), id).toBe(true);
        expect(windowsToolByLinux.get(id), id).toBe(slug);
      }
    }
  });

  it("finds AI clients, filenames and table names in both search indexes", () => {
    const index = buildHomeSearchIndex();
    const rows = buildDirectory();
    for (const [q, href] of [
      ["opencode.db", "/artifact/opencode"],
      ["session_v2", "/linux/opencode-sessions"],
      ["Windsurf Windows", "/artifact/windsurf"],
      ["Windsurf Linux", "/linux/windsurf-cascade"],
      ["ChatGPT Windows", "/artifact/chatgpt"],
      ["ChatGPT Linux", "/linux/chatgpt-exports"],
      ["Claude Code Windows", "/artifact/claudecode"],
      ["Claude Code Linux", "/linux/claude-sessions"],
    ]) {
      expect(
        searchLookupIndex(index, q).map((hit) => hit.h),
        q
      ).toContain(href);
      expect(
        filterDirectory(rows, { ...initialQuery, q }).map((row) => row.url),
        q
      ).toContain(href);
    }
  });

  it.runIf(spawnSync("jq", ["--version"]).status === 0)(
    "summarizes the example files without exposing message text or hook commands",
    () => {
      for (const [slug, keys] of [
        ["claude-hooks", ["event", "groups"]],
        ["codex-history", ["session_id", "utc"]],
        ["continue-sessions", ["sessionId", "dateCreated", "messageCount"]],
        ["kiro-mcp", ["disabled", "automatic", "all", "excluded"]],
        [
          "qwen-sessions",
          ["sessionId", "uuid", "parentUuid", "timestamp", "type", "subtype"],
        ],
      ] as const) {
        const entry = linux.get(slug);
        const filter = entry?.offline.command.split("'")[1];
        if (!entry?.samples || !filter) {
          throw new Error(`Missing example for ${slug}`);
        }
        const output = execFileSync("jq", ["-c", filter, ...entry.samples], {
          cwd: "public/samples/linux",
          encoding: "utf-8",
        });
        for (const line of output.trim().split("\n")) {
          expect(Object.keys(JSON.parse(line)).toSorted(), slug).toEqual(
            keys.toSorted()
          );
        }
      }
    }
  );

  it.runIf(spawnSync("sqlite3", ["--version"]).status === 0)(
    "limits browser results to exact service hosts and UTC times",
    () => {
      const sql = linux.get("ai-web-visits")?.offline.command.split('"')[1];
      const setup = `
        CREATE TABLE urls (id INTEGER, url TEXT);
        CREATE TABLE visits (url INTEGER, visit_time INTEGER);
        INSERT INTO urls VALUES
          (1, 'https://chatgpt.com/c/private'),
          (2, 'https://chatgpt.com.example.org/'),
          (3, 'https://example.org/?q=https://claude.ai/'),
          (4, 'https://claude.ai/chat/private');
        INSERT INTO visits SELECT id, 11644473600000000 + id * 1000000 FROM urls;
      `;
      const result = execFileSync(
        "sqlite3",
        ["-batch", "-init", devNull, ":memory:", setup + sql],
        { encoding: "utf-8" }
      );
      expect(result.trim().split("\n")).toEqual([
        "1970-01-01 00:00:04|claude.ai",
        "1970-01-01 00:00:01|chatgpt.com",
      ]);
    }
  );
});
