import type { ReferenceQuery } from "./commandText";
import { EVIDENCE_FOLDER, quotePowerShell } from "./commandText";
import { EVENTLOG_FOLDER, getEventLogFileName } from "./eventlogs";
import type { ScriptEntry } from "./kapeEntries";
import { joinPathAndMask, stripTrailingBackslashes } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import { isLockedOnLiveSystem, isNtfsMetadata } from "./lockedFiles";

const LEGACY_PATH = /\\(?:windows\.old|documents and settings)\\/iu;
const USER_ROOT = /^C:\\Users\\(?:%user%|\*)(?=\\|$)/iu;
const WILDCARD = /[*?]/u;
const REGEX_MASK = /^regex:\*?/iu;
const LOG_MASK = /\.(?:log|trace|etl|evtx|pf)\*?$/iu;
const LOG_FOLDER = /\\(?:logs?|logfiles)$/iu;
const ENVIRONMENT_PATH = /^%(?<variable>[a-z]+)%(?<rest>.*)$/iu;
const USER_PLACEHOLDER = /%user%/giu;
const SQL_DATABASE = /\.sqlite/iu;
const DRIVE_ROOT = /^[a-z]:\\$/iu;
const BROWSER_HISTORY = /^(?:history|places\.sqlite)\*?$/iu;
const TRANSACTION_LOG = /\.log\*$/iu;

interface ArtifactGuide {
  path: string;
  title: string;
  example?: string;
  note: string;
  queries: ReferenceQuery[];
  ntfsMetadata?: boolean;
}

const EVENT_CHANNELS = new Map([
  ["applicationevents", "Application"],
  ["eventlogs", "System"],
  [
    "eventlogs-rdp",
    "Microsoft-Windows-TerminalServices-LocalSessionManager/Operational",
  ],
  [
    "rdplogs",
    "Microsoft-Windows-TerminalServices-RemoteConnectionManager/Operational",
  ],
]);

const VERIFY: ReferenceQuery = {
  id: "verify",
  language: "powershell",
  label: "Compare a file with its copy in PowerShell",
  code: [
    "$source = Read-Host 'Full source file path'",
    "$copy = Read-Host 'Full copy path'",
    "Get-FileHash -LiteralPath $source, $copy -Algorithm SHA256 |",
    "  Format-List Path, Hash",
  ].join("\n"),
  note: "Enter the paths without quotes. Check that both hashes match. Record the paths and hashes with the collection time.",
};

// Show one current location. Keep every alternate path in Paths on disk.
function exampleEntry(target: KapeTarget, channel?: string): ScriptEntry {
  if (target.slug === "1password") {
    return {
      name: "1Password diagnostic logs",
      path: String.raw`C:\Users\%user%\AppData\Local\1Password\logs`,
      fileMask: "*.log",
      recursive: true,
    };
  }
  if (channel) {
    return {
      name: channel,
      path: EVENTLOG_FOLDER,
      fileMask: getEventLogFileName(channel),
    };
  }
  const current = target.entries.filter(
    (entry) => !LEGACY_PATH.test(entry.path)
  );
  if (target.category === "Browsers") {
    const history = current.find((entry) =>
      BROWSER_HISTORY.test(entry.fileMask ?? "")
    );
    if (history) {
      return history;
    }
  }
  if (target.slug === "registryhivessystem") {
    const software = current.find((entry) => entry.fileMask === "SOFTWARE");
    if (software) {
      return { ...software, fileMask: "SOFTWARE*" };
    }
  }
  return (
    current.find((entry) => !TRANSACTION_LOG.test(entry.fileMask ?? "")) ??
    current[0] ??
    target.entries[0]
  );
}

function liveFolder(path: string): string {
  return path
    .replace(USER_ROOT, "%USERPROFILE%")
    .replace(/^%USERPROFILE%\\AppData\\Local(?=\\|$)/iu, "%LOCALAPPDATA%")
    .replace(/^%USERPROFILE%\\AppData\\Roaming(?=\\|$)/iu, "%APPDATA%")
    .replace(/^C:\\Windows(?=\\|$)/iu, "%SystemRoot%")
    .replace(/^C:\\ProgramData(?=\\|$)/iu, "%ProgramData%")
    .replaceAll(USER_PLACEHOLDER, "*");
}

function folderArgument(folder: string): string {
  const match = folder.match(ENVIRONMENT_PATH)?.groups;
  if (!match) {
    return quotePowerShell(folder);
  }
  const { variable, rest } = match;
  const root = `$env:${variable}`;
  return rest ? `(Join-Path ${root} ${quotePowerShell(rest.slice(1))})` : root;
}

function listFiles(folder: string, entry: ScriptEntry): string {
  const argument = folderArgument(folder);
  const lines: string[] = [];
  let command = `Get-ChildItem -LiteralPath ${argument}`;
  if (WILDCARD.test(folder)) {
    lines.push(
      `Get-Item -Path ${argument} -Force |`,
      "  Where-Object PSIsContainer |"
    );
    command = "  Get-ChildItem";
  }
  const mask = entry.fileMask;
  const regex = mask && REGEX_MASK.test(mask);
  if (mask && !regex) {
    command += ` -Filter ${quotePowerShell(mask)}`;
  }
  lines.push(`${command} -File -Force${entry.recursive ? " -Recurse" : ""} |`);
  if (mask && regex) {
    lines.push(
      `  Where-Object { $_.Name -match ${quotePowerShell(mask.replace(REGEX_MASK, ""))} } |`
    );
  }
  lines.push("  Format-List FullName, Length, LastWriteTimeUtc");
  return lines.join("\n");
}

function exportLog(channel: string): ReferenceQuery {
  const file = getEventLogFileName(channel);
  return {
    id: "wevtutil",
    label: "Export one live event log in PowerShell",
    language: "powershell",
    code: `wevtutil epl '${channel}' '${EVIDENCE_FOLDER}\\${file}'`,
    note: "Create the destination folder first. This exports one channel. Use the offline file if you need the original log.",
  };
}

function robocopyQuery(
  folder: string,
  entry: ScriptEntry
): ReferenceQuery | undefined {
  const mask = entry.fileMask;
  if (
    WILDCARD.test(folder) ||
    (mask
      ? !LOG_MASK.test(mask) || REGEX_MASK.test(mask)
      : !LOG_FOLDER.test(folder))
  ) {
    return;
  }
  const destination = EVIDENCE_FOLDER + folder.slice(2);
  return {
    id: "robocopy",
    label: "Copy files from the image in PowerShell",
    language: "powershell",
    code: [
      "robocopy",
      quotePowerShell(folder),
      quotePowerShell(destination),
      quotePowerShell(mask ?? "*"),
      ...(entry.recursive ? ["/S"] : []),
      "/COPY:DAT /XJ /R:0 /W:0",
    ].join(" "),
    note: `Set the image and destination drives${folder.includes("Alice") ? " and change Alice to the profile folder" : ""}. Use a new destination. Check the file count and failures.`,
  };
}

function sourceNote(target: KapeTarget, entry: ScriptEntry): string {
  if (target.slug === "1password") {
    return "1Password keeps Windows logs for 14 days. Include the log subfolders and keep each user’s files separate.";
  }
  if (isNtfsMetadata(entry)) {
    return "Open the disk image in a forensic tool that reads NTFS metadata. Export the file or named stream from the correct volume.";
  }
  if (target.slug.startsWith("registryhives") || target.slug === "amcache") {
    return "Keep each hive with its .LOG1 and .LOG2 files from the same image. They can contain pending changes.";
  }
  if (
    SQL_DATABASE.test(entry.fileMask ?? "") ||
    (target.category === "Browsers" &&
      BROWSER_HISTORY.test(entry.fileMask ?? ""))
  ) {
    return "Keep each SQLite database with its matching -wal, -shm and -journal files, if present, from the same snapshot.";
  }
  if (isLockedOnLiveSystem(entry)) {
    return "Windows can lock these files. Export them from a read-only image and keep their original folder structure.";
  }
  return "Record the full path and collection time. Keep the original folder structure so files with the same name stay separate.";
}

export function buildArtifactQueries(
  target: KapeTarget
): ArtifactGuide | undefined {
  if (!target.entries.length) {
    return;
  }
  const channel = EVENT_CHANNELS.get(target.slug);
  const entry = exampleEntry(target, channel);
  const note = sourceNote(target, entry);
  if (isNtfsMetadata(entry)) {
    return {
      ntfsMetadata: true,
      path: joinPathAndMask(entry.path, entry.fileMask),
      title: "NTFS metadata",
      note,
      queries: [
        {
          id: "collected",
          language: "powershell",
          label: "Hash the exported NTFS file in PowerShell",
          code: "Get-FileHash -LiteralPath (Read-Host 'Exported file path') -Algorithm SHA256 |\n  Format-List Path, Hash",
          note: "Export the metadata from a disk image first. File Explorer cannot copy it as an ordinary file.",
        },
      ],
    };
  }

  const directory = DRIVE_ROOT.test(entry.path)
    ? entry.path
    : stripTrailingBackslashes(entry.path);
  const live = liveFolder(directory);
  const offline = directory
    .replace(USER_ROOT, "C:\\Users\\Alice")
    .replaceAll(USER_PLACEHOLDER, "Alice")
    .replace(/^C:/iu, "E:");
  const queries: ReferenceQuery[] = [];
  const offlineOnly = isLockedOnLiveSystem(entry) && !channel;
  if (channel) {
    queries.push(exportLog(channel));
  } else if (!offlineOnly) {
    queries.push({
      id: "live",
      language: "powershell",
      label: "PowerShell on a live system",
      code: listFiles(live, entry),
      note: USER_ROOT.test(directory)
        ? "Lists matching files for the current user. Use Offline to check another profile."
        : "Lists matching files without copying them. The last write time is in UTC.",
    });
  }
  queries.push({
    id: "collected",
    language: "powershell",
    label: "PowerShell on a read-only image",
    code: listFiles(offline, entry),
    note: `Replace E: with the mounted volume${offline.includes("Alice") ? " and Alice with the profile folder" : ""}. Export the matching files to a separate drive.`,
  });
  const copy = robocopyQuery(offline, entry);
  if (copy) {
    queries.push(copy);
  }
  queries.push(VERIFY);
  const example = entry.fileMask || undefined;
  const path = offlineOnly ? offline : live;
  const parts = path.split("\\");
  const wildcard = parts.findIndex((part) => WILDCARD.test(part));
  if (wildcard === 1) {
    return { path, title: "Folder pattern", example, note, queries };
  }
  return {
    example,
    path: wildcard === -1 ? path : parts.slice(0, wildcard).join("\\"),
    title: offlineOnly
      ? "Folder on the image"
      : target.slug === "1password"
        ? "Log folder"
        : "Source folder",
    note,
    queries,
  };
}
