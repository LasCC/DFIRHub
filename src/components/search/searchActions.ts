import { NAV_SHORTCUTS } from "@/lib/navigation";
import { RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";
import {
  DASHBOARD_PATH,
  searchListPath,
  stripHtmlExtension,
} from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

export function getBrowseAction(
  query: string,
  kind: SearchSummary["kind"] = "Artifact"
) {
  const { path, browse: label } = RESULT_KINDS[kind];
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
