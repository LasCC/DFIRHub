import type { KapeTarget } from "./kapefiles";
import { getResolvedEntries } from "./kapefiles";
import { hivesForTarget, SYSTEM_HIVE_TARGET } from "./registryHives";

const LEGACY_PATH_PATTERN = /windows\.old|documents and settings/iu;
const TRANSACTION_LOG_PATTERN = /\.log\d?\*?$/iu;
const MATCH_ALL_MASKS = new Set(["*", "*.*"]);
const EXTENSION_MASK_PATTERN = /^\*\.[\w-]+$/u;
const TRAILING_WILDCARD_PATTERN = /\*+$/u;
const TRAILING_SEPARATOR_PATTERN = /[\\/]+$/u;
const TRAILING_WILDCARD_SEGMENT_PATTERN = /(?:\\\*)+$/u;
const MAX_LOCATION_LENGTH = 60;
const LOG_ENTRY_NAME_PATTERN = /\blogs?\b/iu;
const REGISTRY_HIVE_FILES = new Set(hivesForTarget(SYSTEM_HIVE_TARGET));

const PATH_SHORTCUTS: [RegExp, string][] = [
  [/^C:\\Users\\%user%\\AppData\\Roaming/iu, "%AppData%"],
  [/^C:\\Users\\%user%\\AppData\\Local(?=\\|$)/iu, "%LocalAppData%"],
  [/^C:\\Users\\%user%/iu, "%UserProfile%"],
  [/^C:\\ProgramData/iu, "%ProgramData%"],
  [/^C:\\Program Files\*/iu, "C:\\Program Files"],
  [/^C:\\Windows/iu, "%SystemRoot%"],
];

function toReadableFileName(mask: string | undefined): string | null {
  if (
    !mask ||
    MATCH_ALL_MASKS.has(mask) ||
    TRANSACTION_LOG_PATTERN.test(mask)
  ) {
    return null;
  }
  if (EXTENSION_MASK_PATTERN.test(mask)) {
    return mask;
  }
  const withoutTrailingWildcard = mask.replace(TRAILING_WILDCARD_PATTERN, "");
  if (withoutTrailingWildcard.includes("*")) {
    return null;
  }
  return REGISTRY_HIVE_FILES.has(withoutTrailingWildcard)
    ? `${withoutTrailingWildcard} hive`
    : withoutTrailingWildcard;
}

function limitPathDepth(path: string): string {
  const segments = path.split("\\");
  while (
    segments.length > 2 &&
    segments.join("\\").length > MAX_LOCATION_LENGTH
  ) {
    segments.pop();
  }
  return segments.join("\\");
}

export function shortenWindowsPath(path: string): string {
  const trimmed = path
    .replace(TRAILING_SEPARATOR_PATTERN, "")
    .replace(TRAILING_WILDCARD_SEGMENT_PATTERN, "");
  for (const [pattern, replacement] of PATH_SHORTCUTS) {
    if (pattern.test(trimmed)) {
      return trimmed.replace(pattern, replacement);
    }
  }
  return trimmed;
}

function uniqueCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function rankExactNamesFirst(fileNames: string[]): string[] {
  const exact = fileNames.filter((name) => !name.startsWith("*"));
  const extensions = fileNames.filter((name) => name.startsWith("*"));
  return [...exact, ...extensions];
}

export interface ArtifactEvidence {
  keyFiles: string[];
  locations: string[];
  mentionsLogs: boolean;
}

export function getArtifactEvidence(target: KapeTarget): ArtifactEvidence {
  // Keep shared targets such as ApplicationEvents out of product file locations.
  const entries = target.entries.filter(
    (entry) => !LEGACY_PATH_PATTERN.test(entry.path)
  );
  const fileNames = entries.flatMap((entry) => {
    const fileName = toReadableFileName(entry.fileMask);
    return fileName ? [fileName] : [];
  });
  return {
    keyFiles: rankExactNamesFirst(uniqueCaseInsensitive(fileNames)),
    locations: uniqueCaseInsensitive(
      entries.map((entry) => limitPathDepth(shortenWindowsPath(entry.path)))
    ),
    mentionsLogs: getResolvedEntries(target).some((entry) =>
      LOG_ENTRY_NAME_PATTERN.test(entry.name)
    ),
  };
}
