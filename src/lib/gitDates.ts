import { execFileSync } from "node:child_process";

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

export function lastModified(paths: string[], repo = process.cwd()) {
  const files = paths.map((path) => `:(literal)${path}`);
  return readHistory(repo, ["-1", "--format=%cI", "--", ...files]).at(0);
}

// A source file may predate DFIRHub by years. It is not a publication date.
// Use the latest change to the page content, its notes or its specific sources.
export function pageModified(paths: string[], sources: (string | undefined)[]) {
  const local = lastModified(paths);
  if (!local) {
    return;
  }
  return sources.reduce<string>(
    (latest, date) =>
      date && Date.parse(date) > Date.parse(latest) ? date : latest,
    local
  );
}

export function fileDates(repo: string, folder: string) {
  const dates = new Map<string, string>();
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
    } else if (line && currentDate && !dates.has(line)) {
      dates.set(line, currentDate);
    }
  }
  return dates;
}
