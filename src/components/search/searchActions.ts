import { NAV_SHORTCUTS } from "@/lib/navigation";
import {
  ARTIFACTS_PATH,
  COLLECTIONS_PATH,
  EVENTLOG_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  artifactPath,
  eventLogPath,
  registryPath,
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

export const SUGGESTED_REFERENCES: SearchSummary[] = [
  {
    title: "Prefetch",
    category: "Windows",
    kind: "Artifact",
    kapeName: "Prefetch",
    url: artifactPath("prefetch"),
  },
  {
    title: "UserAssist",
    category: "Registry",
    kind: "Registry",
    url: registryPath("userassist"),
  },
  {
    title: "Event ID 4624: Successful logon",
    category: "Event log",
    kind: "EventLog",
    url: eventLogPath("security/4624"),
  },
];

export const SUGGESTED_QUERIES = ["Amcache", "Chrome", "4624"] as const;

const destinations = NAV_SHORTCUTS.map((link) => ({
  ...link,
  label: link.key === "converter" ? "Sigma converter" : link.label,
}));

export function matchingDestinations(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) {
    return destinations;
  }
  return destinations.filter(
    ({ label, keys }) =>
      term.length >= 2 &&
      (label.toLowerCase().includes(term) || keys.join(" ") === term)
  );
}
