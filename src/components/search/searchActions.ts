import { NAV_SHORTCUTS } from "@/lib/navigation";
import {
  ARTIFACTS_PATH,
  COLLECTIONS_PATH,
  DASHBOARD_PATH,
  EVENTLOG_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  artifactPath,
  eventLogPath,
  registryPath,
  searchListPath,
  stripHtmlExtension,
} from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

import { RESULT_KINDS } from "./searchResult";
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

export function getReferenceCopy({ kind, location, url }: SearchSummary) {
  if (location?.trim()) {
    return { kind, label: RESULT_KINDS[kind].locationLabel, value: location };
  }
  return {
    kind: "link",
    label: "link",
    value: `${SITE_URL}${stripHtmlExtension(url)}`,
  };
}

export const BROWSE_ALL_VALUE = "browse-all-results";

export const SUGGESTED_REFERENCES: SearchSummary[] = [
  {
    title: "Prefetch",
    description:
      "Check the executable name, run count and recorded execution times in a Prefetch file.",
    category: "Windows",
    kind: "Artifact",
    location: "C:\\Windows\\prefetch\\*.pf",
    url: artifactPath("prefetch"),
  },
  {
    title: "UserAssist",
    description:
      "Review programs opened through Windows Explorer, with run counts and timestamps for the current user.",
    category: "Registry",
    kind: "Registry",
    location:
      "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\UserAssist\\*\\Count",
    url: registryPath("userassist"),
  },
  {
    title: "Event ID 4624: Successful logon",
    description:
      "Check the account, logon type and source address for a successful sign-in on this computer.",
    category: "Event log",
    kind: "EventLog",
    location: "Security.evtx",
    url: eventLogPath("security/4624"),
  },
  {
    title: "Evidence of execution",
    description:
      "Compare records of program execution across multiple Windows artifacts. Open the collection to see the included sources and their paths.",
    category: "Compound",
    kind: "Collection",
    url: artifactPath("evidenceofexecution"),
  },
];

export const SUGGESTED_QUERIES = ["Amcache", "Chrome", "4624"] as const;

const destinations = NAV_SHORTCUTS.map((link) => ({
  ...link,
  label: link.key === "converter" ? "Sigma converter" : link.label,
}));

const workspaceViews = [
  {
    key: "saved",
    label: "Saved references",
    href: `${DASHBOARD_PATH}?view=saved`,
    keys: [],
    terms: ["saved", "bookmarks", "favorites"],
  },
  {
    key: "recent",
    label: "Recently viewed",
    href: `${DASHBOARD_PATH}?view=recent`,
    keys: [],
    terms: ["recent", "history"],
  },
] as const;

export function matchingDestinations(query: string) {
  const term = query.trim().toLowerCase();
  if (!term) {
    return destinations;
  }
  if (term.length < 2) {
    return [];
  }
  return [
    ...destinations.filter(
      ({ label, keys }) =>
        label.toLowerCase().includes(term) || keys.join(" ") === term
    ),
    ...workspaceViews.filter(
      ({ label, terms }) =>
        label.toLowerCase().startsWith(term) ||
        terms.some((word) => word.startsWith(term))
    ),
  ];
}
