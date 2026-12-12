import { execFileSync } from "node:child_process";

export interface GitDates {
  modified: string;
  published: string;
}

const histories = new Map<string, string[]>();

function readHistory(repo: string, args: string[]): string[] {
  const key = JSON.stringify([repo, ...args]);
  const cached = histories.get(key);
  if (cached) {
    return cached;
  }
  const git = (...command: string[]) =>
    execFileSync("git", ["-C", repo, ...command], {
      encoding: "utf-8",
      maxBuffer: 256 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  let history: string[] = [];
  try {
    if (git("rev-parse", "--is-shallow-repository") === "false") {
      history = git("log", ...args).split("\n");
    }
  } catch {
    // Source archives and build environments without Git have no dates.
  }
  histories.set(key, history);
  return history;
}

function readGitDates(repo: string, path: string): GitDates | undefined {
  const dates = readHistory(repo, ["--follow", "--format=%cI", "--", path]);
  const modified = dates.at(0);
  const published = dates.at(-1);
  return modified && published ? { modified, published } : undefined;
}

export function lastModified(paths: string[]): string | undefined {
  return readHistory(process.cwd(), ["-1", "--format=%cI", "--", ...paths]).at(
    0
  );
}

/**
 * The later of the batch file date and the analyst notes date, so the
 * sitemap lastmod (and IndexNow on deploy) follows edits to the notes too.
 */
export function sourceDates(repo: string, path: string, notesFile: string) {
  const source = readGitDates(repo, path);
  const notes = source && readGitDates(process.cwd(), notesFile);
  const annotated =
    source && notes && Date.parse(notes.modified) > Date.parse(source.modified)
      ? { ...source, modified: notes.modified }
      : source;
  return (hasNotes: boolean) => (hasNotes ? annotated : source);
}

export function fileDates(repo: string, folder: string): Map<string, GitDates> {
  const dates = new Map<string, GitDates>();
  const history = readHistory(repo, [
    "--format=@@%cI",
    "--name-only",
    "--",
    folder,
  ]);
  let currentDate = "";
  for (const line of history) {
    if (line.startsWith("@@")) {
      currentDate = line.slice(2);
    } else if (line && currentDate) {
      dates.set(line, {
        modified: dates.get(line)?.modified ?? currentDate,
        published: currentDate,
      });
    }
  }
  return dates;
}
