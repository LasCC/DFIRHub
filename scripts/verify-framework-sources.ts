// From the project root: bun scripts/verify-framework-sources.ts /path/to/upstream
// Each upstream/<slug> must already contain the pinned commit. No checkout needed.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

import { frameworks } from "../src/lib/frameworks";

function catFile(gitDir: string, type: string, object: string) {
  // Read raw objects only, even in a partial clone or a repo with replace refs.
  const { status, stdout, error } = spawnSync(
    "git",
    ["--no-replace-objects", "--git-dir", gitDir, "cat-file", type, object],
    {
      encoding: "utf-8",
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" },
      maxBuffer: 64 * 1024 * 1024,
    }
  );
  if (error) {
    throw error;
  }
  return status === 0 ? stdout : undefined;
}

function sourceReader(gitDir: string, revision: string) {
  const files = new Map<string, string[] | undefined>();
  return (file: string) => {
    if (!files.has(file)) {
      const lines = catFile(gitDir, "blob", `${revision}:${file}`)?.split(
        /\r?\n/u
      );
      if (lines?.at(-1) === "") {
        lines.pop();
      }
      files.set(file, lines);
    }
    return files.get(file);
  };
}

export function verifyFrameworkSources(root: string, profiles = frameworks) {
  const errors: string[] = [];
  let ranges = 0;
  let matches = 0;
  let external = 0;
  for (const { slug, repo, revision, findings } of profiles) {
    const dir = path.join(root, slug);
    const dotGit = path.join(dir, ".git");
    const gitDir = existsSync(dotGit) ? dotGit : dir;
    if (catFile(gitDir, "-t", revision)?.trim() !== "commit") {
      errors.push(`${dir}: cannot read pinned commit ${revision}`);
      continue;
    }

    const prefix = `https://github.com/${repo}/blob/${revision}/`;
    const readLines = sourceReader(gitDir, revision);
    for (const { id, sources, match } of findings) {
      const local = sources.filter((source) => source.startsWith(prefix));
      ranges += local.length;
      external += sources.length - local.length;
      matches++;
      const citations = local.map((source) => ({ source, text: undefined }));
      for (const { source, text } of [...citations, match]) {
        const ref = source.slice(prefix.length);
        const label = `${slug}#${id} ${ref}`;
        const [file, range = ""] = ref.split("#L");
        const [start, end = start] = range.split("-L").map(Number);
        const lines = readLines(file);
        if (!lines) {
          errors.push(`${label}: cannot read file at ${revision}`);
        } else if (!(start >= 1 && start <= end && end <= lines.length)) {
          errors.push(`${label}: out of bounds (${lines.length} lines)`);
        } else if (text !== undefined && !lines[start - 1].includes(text)) {
          errors.push(`${label}: missing literal ${JSON.stringify(text)}`);
        }
      }
    }
  }
  return { errors, ranges, matches, external };
}

if (import.meta.main) {
  const root = process.argv[2];
  if (!root || process.argv.length !== 3) {
    console.error(
      "Usage: bun scripts/verify-framework-sources.ts <upstream-dir>"
    );
    process.exitCode = 2;
  } else {
    const { errors, ranges, matches, external } = verifyFrameworkSources(root);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exitCode = 1;
    } else {
      console.log(
        `Verified ${frameworks.length} profiles, ${ranges} local citations and ${matches} literal matches. Skipped ${external} external URLs.`
      );
    }
  }
}
