import type { KapeTarget } from "./kapefiles";
import { getResolvedEntries } from "./kapefiles";
import { hivesForTarget, SYSTEM_HIVE_TARGET } from "./registryHives";
import { shortenWindowsPath } from "./windowsPath";

const LEGACY_PATH_PATTERN = /windows\.old|documents and settings/iu;
const MATCH_ALL_MASKS = new Set(["*", "*.*"]);
const REGEX_MASK_PATTERN = /^regex:/iu;
const WILDCARD_PATTERN = /[*?]/u;
const MAX_LOCATION_LENGTH = 60;
const LOG_ENTRY_NAME_PATTERN = /\blogs?\b/iu;
const REGISTRY_HIVE_FILES = new Set(hivesForTarget(SYSTEM_HIVE_TARGET));

function toReadableFileName(mask: string | undefined): string | null {
  // Keep the full regex in the collection rule. A filename or glob can also
  // stand on its own in the summary, including the star in pfirewall.*.
  if (!mask || MATCH_ALL_MASKS.has(mask) || REGEX_MASK_PATTERN.test(mask)) {
    return null;
  }
  return REGISTRY_HIVE_FILES.has(mask) ? `${mask} hive` : mask;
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
  const exact = fileNames.filter((name) => !WILDCARD_PATTERN.test(name));
  const patterns = fileNames.filter((name) => WILDCARD_PATTERN.test(name));
  return [...exact, ...patterns];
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
