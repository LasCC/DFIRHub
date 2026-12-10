import type { RegistryArtifact, RegistryEntry } from "./registry";

export interface RegistryHiveInfo {
  hive: string;
  /** Where the hive file is on disk. */
  file: string;
  fileName: string;
  /** reg.exe root on a live system. Absent when Windows does not mount it. */
  liveRoot?: string;
  /** Root as Regedit shows it in the address bar. */
  regeditRoot?: string;
  note?: string;
}

export interface RegistryQuery {
  label: string;
  note?: string;
  code: string;
  language: "batch" | "powershell";
}

const EVIDENCE_FOLDER = String.raw`D:\Evidence`;
const MAX_PATHS = 6;
const SYSTEM_ONLY_NOTE =
  "Only the SYSTEM account can read this hive on a live system. Read a copy offline.";

const HIVES: Record<string, Omit<RegistryHiveInfo, "hive">> = {
  DEFAULT: {
    file: String.raw`C:\Windows\System32\config\DEFAULT`,
    liveRoot: String.raw`HKU\.DEFAULT`,
    regeditRoot: String.raw`HKEY_USERS\.DEFAULT`,
  },
  NTUSER: {
    file: String.raw`C:\Users\<user>\NTUSER.DAT`,
    liveRoot: "HKCU",
    regeditRoot: "HKEY_CURRENT_USER",
  },
  SAM: {
    file: String.raw`C:\Windows\System32\config\SAM`,
    note: SYSTEM_ONLY_NOTE,
  },
  SECURITY: {
    file: String.raw`C:\Windows\System32\config\SECURITY`,
    note: SYSTEM_ONLY_NOTE,
  },
  SOFTWARE: {
    file: String.raw`C:\Windows\System32\config\SOFTWARE`,
    liveRoot: String.raw`HKLM\SOFTWARE`,
    regeditRoot: String.raw`HKEY_LOCAL_MACHINE\SOFTWARE`,
  },
  SYSTEM: {
    file: String.raw`C:\Windows\System32\config\SYSTEM`,
    liveRoot: String.raw`HKLM\SYSTEM`,
    regeditRoot: String.raw`HKEY_LOCAL_MACHINE\SYSTEM`,
  },
  User: {
    file: String.raw`C:\Users\<user>\AppData\Local\Packages\<app>\SystemAppData\Helium\User.dat`,
    note: "Each Microsoft Store app has its own User.dat. Windows loads it only while the app runs, so read a copy offline.",
  },
  UsrClass: {
    file: String.raw`C:\Users\<user>\AppData\Local\Microsoft\Windows\UsrClass.dat`,
    liveRoot: String.raw`HKCU\Software\Classes`,
    regeditRoot: String.raw`HKEY_CURRENT_USER\Software\Classes`,
  },
};

const OFFLINE_FILE_NAMES: Record<string, string> = {
  NTUSER: "NTUSER.DAT",
  User: "User.dat",
  UsrClass: "UsrClass.dat",
};

const CONTROL_SET_PATTERN = /^ControlSet(?:\*|00\*|\d{3})(?=\\|$)/iu;
const WILDCARD_SEGMENT = /\*/u;

export function getHiveInfo(hive: string): RegistryHiveInfo {
  const info = HIVES[hive] ?? { file: hive };
  return { fileName: info.file.split("\\").at(-1) ?? hive, hive, ...info };
}

/**
 * The key path as it appears on a running system. On a live system the
 * SYSTEM hive shows the active control set as CurrentControlSet.
 */
export function toLiveKeyPath(entry: RegistryEntry): string {
  return entry.hive === "SYSTEM"
    ? entry.keyPath.replace(CONTROL_SET_PATTERN, "CurrentControlSet")
    : entry.keyPath;
}

/**
 * The key path inside an offline hive. An offline SYSTEM hive has no
 * CurrentControlSet, so point at ControlSet001 (check Select\Current).
 */
function toOfflineKeyPath(entry: RegistryEntry): string {
  return entry.hive === "SYSTEM"
    ? entry.keyPath.replace(CONTROL_SET_PATTERN, "ControlSet001")
    : entry.keyPath;
}

export function toLivePath(entry: RegistryEntry): string | undefined {
  const { liveRoot } = getHiveInfo(entry.hive);
  return liveRoot ? `${liveRoot}\\${toLiveKeyPath(entry)}` : undefined;
}

/** Cuts the path at the first segment with a wildcard. */
function withoutWildcards(keyPath: string): string {
  const segments = keyPath.split("\\");
  const firstWildcard = segments.findIndex((segment) =>
    WILDCARD_SEGMENT.test(segment)
  );
  return firstWildcard === -1
    ? keyPath
    : segments.slice(0, firstWildcard).join("\\");
}

export function toRegeditPath(entry: RegistryEntry): string | undefined {
  const { regeditRoot } = getHiveInfo(entry.hive);
  if (!regeditRoot) {
    return undefined;
  }
  return `${regeditRoot}\\${withoutWildcards(toLiveKeyPath(entry))}`;
}

const quotePowerShell = (value: string): string =>
  `'${value.replaceAll("'", "''")}'`;

interface QueryTarget {
  path: string;
  /** Value names to read. Empty means the whole key. */
  valueNames: string[];
  recursive: boolean;
}

/**
 * One target per key, with all its values, so a key with four values gives
 * one command and not four.
 */
function collectTargets(
  entries: RegistryEntry[],
  toPath: (entry: RegistryEntry) => string | undefined
): QueryTarget[] {
  const targets = new Map<string, QueryTarget & { wholeKey: boolean }>();
  for (const entry of entries) {
    const path = toPath(entry);
    if (!path) {
      continue;
    }
    const recursive = entry.recursive || WILDCARD_SEGMENT.test(path);
    const key = `${path}|${recursive}`;
    const target = targets.get(key) ?? {
      path,
      recursive,
      valueNames: [],
      wholeKey: false,
    };
    if (!entry.valueName) {
      target.wholeKey = true;
    } else if (!target.valueNames.includes(entry.valueName)) {
      target.valueNames.push(entry.valueName);
    }
    targets.set(key, target);
  }
  return [...targets.values()]
    .map(({ wholeKey, ...target }) => ({
      ...target,
      valueNames: wholeKey ? [] : target.valueNames,
    }))
    .slice(0, MAX_PATHS);
}

function regQueryLine(target: QueryTarget): string {
  const path = target.recursive ? withoutWildcards(target.path) : target.path;
  const parts = [`reg query "${path}"`];
  // reg query takes one /v. For several values, list the whole key.
  if (target.valueNames.length === 1) {
    parts.push(`/v "${target.valueNames[0]}"`);
  }
  if (target.recursive) {
    parts.push("/s");
  }
  return parts.join(" ");
}

// PowerShell has HKCU: and HKLM: drives only. Other roots use the provider path.
function toPowerShellPath(path: string): string {
  if (path.startsWith("HKU\\")) {
    return `Registry::HKEY_USERS${path.slice("HKU".length)}`;
  }
  return path.replace("\\", ":\\");
}

function powerShellLine(target: QueryTarget): string {
  // The registry provider accepts wildcards in -Path.
  const path = quotePowerShell(toPowerShellPath(target.path));
  const name =
    target.valueNames.length > 0
      ? ` -Name ${target.valueNames.map(quotePowerShell).join(", ")}`
      : "";
  if (target.recursive) {
    return `Get-ChildItem -Path ${path} -Recurse | Get-ItemProperty${name} -ErrorAction SilentlyContinue`;
  }
  return `Get-ItemProperty -Path ${path}${name}`;
}

function offlineMountName(hive: string): string {
  return `HKLM\\DFIR_${hive.toUpperCase()}`;
}

function offlineBlock(entries: RegistryEntry[]): string {
  const hives = [...new Set(entries.map((entry) => entry.hive))];
  const lines: string[] = [];
  for (const hive of hives) {
    const mount = offlineMountName(hive);
    const fileName = OFFLINE_FILE_NAMES[hive] ?? hive;
    const targets = collectTargets(
      entries.filter((entry) => entry.hive === hive),
      (entry) => `${mount}\\${toOfflineKeyPath(entry)}`
    );
    lines.push(
      `reg load ${mount} "${EVIDENCE_FOLDER}\\${fileName}"`,
      ...targets.map(regQueryLine),
      `reg unload ${mount}`
    );
  }
  return lines.join("\n");
}

export function buildRegistryQueries(
  artifact: RegistryArtifact
): RegistryQuery[] {
  const liveTargets = collectTargets(artifact.entries, toLivePath);
  const liveQueries: RegistryQuery[] =
    liveTargets.length > 0
      ? [
          {
            code: liveTargets.map(regQueryLine).join("\n"),
            label: "reg query on a live system",
            language: "batch",
            note: "Built into Windows. Binary values print as hex.",
          },
          {
            code: liveTargets.map(powerShellLine).join("\n"),
            label: "PowerShell on a live system",
            language: "powershell",
          },
        ]
      : [];

  return [
    ...liveQueries,
    {
      code: offlineBlock(artifact.entries),
      label: "Collected hive file",
      language: "batch",
      note: "Run as administrator on a copy of the hive. reg load can write the transaction logs into the file.",
    },
  ];
}

export function getRegeditPaths(artifact: RegistryArtifact): string[] {
  return [
    ...new Set(artifact.entries.flatMap((entry) => toRegeditPath(entry) ?? [])),
  ].slice(0, MAX_PATHS);
}
