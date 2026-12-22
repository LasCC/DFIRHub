import type { ReferenceQuery } from "./commandText";
import { EVIDENCE_FOLDER, quotePowerShell } from "./commandText";
import type { RegistryArtifact, RegistryEntry } from "./registry";
import { getHiveInfo } from "./registryHives";

export { getHiveInfo } from "./registryHives";

type RegistryQuery = ReferenceQuery & {
  id: "live" | "powershell" | "collected";
};

const MAX_PATHS = 6;
const CONTROL_SET_PATTERN = /^ControlSet(?:\*|00\*|\d{3})(?=\\|$)/iu;
const WILDCARD_SEGMENT = /\*/u;

/**
 * The key path as it appears on a running system. On a live system the
 * SYSTEM hive shows the active control set as CurrentControlSet.
 */
function toLiveKeyPath(entry: RegistryEntry): string {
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

function toRegeditPath(entry: RegistryEntry): string | undefined {
  const { regeditRoot } = getHiveInfo(entry.hive);
  if (!regeditRoot) {
    return undefined;
  }
  return `${regeditRoot}\\${withoutWildcards(toLiveKeyPath(entry))}`;
}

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
    const { recursive } = entry;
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
  // reg query needs a concrete key. Search from the last fixed segment
  // when the source pattern spans multiple keys.
  const path = withoutWildcards(target.path);
  const parts = [`reg query "${path}"`];
  // reg query takes one /v. For several values, list the whole key.
  if (target.valueNames.length === 1) {
    parts.push(`/v "${target.valueNames[0]}"`);
  }
  if (target.recursive || path !== target.path) {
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

function powerShellBlock(target: QueryTarget): string {
  // The registry provider accepts wildcards in -Path.
  const path = quotePowerShell(toPowerShellPath(target.path));
  const name =
    target.valueNames.length > 0
      ? ` -Name ${target.valueNames.map(quotePowerShell).join(", ")}`
      : "";
  // Values belong to the key itself. Get-ChildItem only reads its subkeys.
  const matched = `Get-ItemProperty -Path ${path}${name}`;
  if (!target.recursive) {
    return matched;
  }
  // Resolve patterns first. Passing -Path straight to -Recurse can turn
  // the final segment into a recursive name search.
  const children = WILDCARD_SEGMENT.test(target.path)
    ? `Get-Item -Path ${path} | Get-ChildItem -Recurse`
    : `Get-ChildItem -LiteralPath ${path} -Recurse`;
  return `${matched}\n${children} | Get-ItemProperty${name} -ErrorAction SilentlyContinue`;
}

function offlineMountName(hive: string): string {
  return `HKLM\\DFIR_${hive.toUpperCase()}`;
}

function offlineBlock(entries: RegistryEntry[]): string {
  const hives = [...new Set(entries.map((entry) => entry.hive))];
  const lines: string[] = [];
  for (const hive of hives) {
    const mount = offlineMountName(hive);
    const fileName = getHiveInfo(hive).fileName;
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
            code: liveTargets.map(powerShellBlock).join("\n"),
            id: "powershell",
            label: "PowerShell on a live system",
            language: "powershell",
          },
          {
            code: liveTargets.map(regQueryLine).join("\n"),
            id: "live",
            label: "reg query on a live system",
            language: "batch",
            note: "Built into Windows. Binary values print as hex.",
          },
        ]
      : [];

  return [
    ...liveQueries,
    {
      code: offlineBlock(artifact.entries),
      id: "collected",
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
