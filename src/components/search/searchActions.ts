import {
  ARTIFACTS_PATH,
  COLLECTIONS_PATH,
  EVENTLOG_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  searchListPath,
} from "@/lib/routes";

import type { SearchSummary } from "./searchResult";

const CATALOGS = {
  Artifact: { path: ARTIFACTS_PATH, label: "Browse artifacts" },
  Collection: { path: COLLECTIONS_PATH, label: "Browse collections" },
  EventLog: { path: EVENTLOG_INDEX_PATH, label: "Browse event logs" },
  Registry: { path: REGISTRY_INDEX_PATH, label: "Browse registry artifacts" },
};

export function getBrowseAction(
  query: string,
  kind: SearchSummary["kind"] = "Artifact"
) {
  const { path, label } = CATALOGS[kind];
  return { href: searchListPath(path, query), label };
}

export async function copyKapeCommand(kapeName: string) {
  const { buildKapeArguments } = await import("@/lib/kapeCommand");
  await navigator.clipboard.writeText(
    ["kape.exe", ...buildKapeArguments({ kapeName })].join(" ")
  );
}

export const BROWSE_ALL_VALUE = "browse-all-results";

export const SUGGESTED_QUERIES = [
  "Prefetch",
  "Amcache",
  "SRUM",
  "Chrome",
  "EventLogs",
  "UserAssist",
  "4624",
] as const;
