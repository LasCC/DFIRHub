import { execFileSync } from "node:child_process";
import path from "node:path";

// Astro requests each family for its pages, sitemap and related links. Share
// the Git reads within a build, regardless of how many records use one file.
const cache = new Map<string, string>();

function git(repo: string, args: string[], input?: string) {
  const key = JSON.stringify([repo, args, input]);
  const cached = cache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  let output = "";
  try {
    output = execFileSync("git", ["-C", repo, ...args], {
      encoding: "utf-8",
      input,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["pipe", "pipe", "ignore"],
    });
  } catch {
    // Archives and builds with incomplete history can omit modification dates.
  }
  cache.set(key, output);
  return output;
}

function history(repo: string, args: string[], paths: string[]) {
  if (git(repo, ["rev-parse", "--is-shallow-repository"]).trim() !== "false") {
    return "";
  }
  return git(repo, [
    "log",
    "--no-renames",
    ...args,
    "--",
    ...paths.map((file) => ":(literal)" + file),
  ]);
}

export function lastModified(paths: string[], repo = process.cwd()) {
  return history(repo, ["-1", "--format=%cI"], paths).trim() || undefined;
}

export function latestDate(dates: Iterable<string | undefined>) {
  let latest: string | undefined;
  for (const date of dates) {
    if (date && (!latest || Date.parse(date) > Date.parse(latest))) {
      latest = date;
    }
  }
  return latest;
}

function datedFiles(log: string) {
  const dates = new Map<string, string>();
  let current = "";
  for (const line of log.split("\n")) {
    if (line.startsWith("@@")) {
      current = line.slice(2);
    } else if (line && current && !dates.has(line)) {
      dates.set(line, current);
    }
  }
  return dates;
}

export function fileDates(repo: string, folder: string) {
  return datedFiles(history(repo, ["--format=@@%cI", "--name-only"], [folder]));
}

interface Version {
  date: string;
  id: string;
}

function versions(filename: string, repo: string) {
  const file = filename.replaceAll(path.sep, "/");
  const log = history(repo, ["--format=@@%cI", "--raw", "--no-abbrev"], [file]);
  const result: Version[] = [];
  let date = "";
  for (const line of log.split("\n")) {
    if (line.startsWith("@@")) {
      date = line.slice(2);
    } else if (line.endsWith("\t" + file)) {
      const [, mode, , id] = line.split(" ");
      if (mode === "100644" || mode === "160000") {
        result.push({ date, id });
      }
    }
  }
  return result;
}

// Date upstream files when DFIRHub picked up a change, even if the upstream
// commit predates this site. Compare all consecutive pins in one Git process.
export function importedDates(
  directory: string,
  folder: string,
  repo = process.cwd()
) {
  const pins = versions(directory, repo);
  const first = pins.at(-1);
  const upstream = path.join(repo, directory);
  if (
    !first ||
    git(upstream, ["rev-parse", "--is-shallow-repository"]).trim() !== "false"
  ) {
    return new Map<string, string>();
  }
  const pairs = pins
    .slice(0, -1)
    .map(
      ({ date, id }, i) => "@@" + date + "\n" + id + " " + pins[i + 1].id + "\n"
    );
  const changes = git(
    upstream,
    [
      "diff-tree",
      "--stdin",
      "--no-commit-id",
      "--name-only",
      "--no-renames",
      "-r",
      "--",
      folder,
    ],
    pairs.join("")
  );
  if (pairs.length && !changes) {
    return new Map<string, string>();
  }
  const initial = git(upstream, [
    "ls-tree",
    "-r",
    "--name-only",
    first.id,
    "--",
    folder,
  ]);
  return datedFiles(changes + "@@" + first.date + "\n" + initial);
}

// Read the two-space slug keys in the editorial maps as text. Never execute
// historical source. A change to a shared constant affects just its users.
const EDITORIAL_MAP =
  /^(?:export )?const (?:INSIGHTS|aiToolInsights|[A-Z_]+_(?:DESCRIPTIONS|TITLES|SUMMARIES|COMPARISONS))\b[^\n]*= \{\r?\n(?<body>[\s\S]*?)^\};/mu;
const SLUG = /^ {2}"?(?<key>[a-z0-9_/-]+)"?:/u;
const NUMERIC_ID = /^\d[\d_]*$/u;
const CONSTANT = /^const (?<name>[A-Z_]+)[^=\n]*=\s*(?<value>[\s\S]*?);$/gmu;
const IDENTIFIER = /\b[A-Z][A-Z_]+\b/gu;
const SPACE = /\s+/gu;
function notes(source: string) {
  const records = new Map<string, string>();
  const map = EDITORIAL_MAP.exec(source);
  if (!map?.groups) {
    return records;
  }
  const constants = new Map(
    Array.from(
      source.slice(0, map.index).matchAll(CONSTANT),
      ([, key, value]) => [key, value]
    )
  );
  let key = "";
  for (const line of map.groups.body.split("\n")) {
    const slug = SLUG.exec(line)?.groups?.key;
    if (slug) {
      // Formatted numeric object keys such as 10_000 stand for event ID 10000.
      key = NUMERIC_ID.test(slug) ? slug.replaceAll("_", "") : slug;
    }
    if (key && !line.trimStart().startsWith("//")) {
      const text = line.replaceAll(
        IDENTIFIER,
        (name) => constants.get(name) ?? name
      );
      records.set(
        key,
        (records.get(key) ?? "") + text.replaceAll(SPACE, " ").trim()
      );
    }
  }
  return records;
}

export function recordDates(
  file: string,
  repo = process.cwd(),
  batch?: {
    directory: string;
    records: (source: string) => Map<string, string>;
  }
) {
  const changes = versions(batch?.directory ?? file, repo);
  const dates = new Map<string, string>();
  if (!changes.length) {
    return dates;
  }
  const objects = changes.map(({ id }) => (batch ? id + ":" + file : id));
  const data = git(
    batch ? path.join(repo, batch.directory) : repo,
    ["cat-file", "--batch", "-Z"],
    objects.join("\0") + "\0"
  ).split("\0");
  if (data.length !== 2 * changes.length + 1) {
    return dates;
  }
  let previous = new Map<string, string>();
  for (let i = changes.length - 1; i >= 0; i--) {
    // With -Z each header and each blob ends in NUL. The same batch may
    // remain pinned through several updates to unrelated upstream files.
    if (i < changes.length - 1 && data[2 * i] === data[2 * i + 2]) {
      continue;
    }
    const current = (batch?.records ?? notes)(data[2 * i + 1]);
    for (const key of new Set([...current.keys(), ...previous.keys()])) {
      if (previous.get(key) !== current.get(key)) {
        dates.set(key, changes[i].date);
      }
    }
    previous = current;
  }
  return dates;
}
