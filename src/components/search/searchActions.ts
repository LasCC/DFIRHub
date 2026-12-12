import {
  ARTIFACTS_PATH,
  EVENTLOG_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  searchListPath,
} from "@/lib/routes";

const BROWSE_ALL_PATHS: Record<string, string> = {
  "Event log": EVENTLOG_INDEX_PATH,
  Registry: REGISTRY_INDEX_PATH,
};

export function browseAllHref(category: string | null, query: string): string {
  return searchListPath(
    (category && BROWSE_ALL_PATHS[category]) ?? ARTIFACTS_PATH,
    query
  );
}

export async function copyKapeCommand(kapeName: string) {
  const { artifactCommandConfig, buildKapeArguments } =
    await import("@/lib/builder/kapeCommand");
  const config = artifactCommandConfig({ kapeName });
  await navigator.clipboard.writeText(
    ["kape.exe", ...buildKapeArguments(config)].join(" ")
  );
}

export const BROWSE_ALL_VALUE = "browse-all-results";

export const SUGGESTED_QUERIES = [
  "prefetch",
  "amcache",
  "srum",
  "chrome",
  "eventlogs",
] as const;
