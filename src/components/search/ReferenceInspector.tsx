import {
  Bookmark,
  BookmarkCheck,
  Clock3,
  Keyboard,
  FolderOpen,
  Search,
} from "lucide-react";

import { NAV_ICONS } from "@/components/layout/navigationIcons";
import { toggleBookmark } from "@/components/reference/library";
import { useIsMac } from "@/hooks/useIsMac";
import { categoryLabel, RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import type { matchingDestinations } from "./searchActions";
import { getReferenceCopy } from "./searchActions";
import { ResultIcon } from "./SearchSources";

export const pageIcons = { ...NAV_ICONS, saved: Bookmark, recent: Clock3 };

const queryExamples = {
  Artifact: ["Amcache", "Chrome", "Jump Lists"],
  Collection: ["Cloud storage", "Triage", "Browsers"],
  EventLog: ["4624", "4688", "7045"],
  Container: ["Docker events", "crictl", "RepoDigests"],
  Kubernetes: ["auditID", "pod UID", "kubelet"],
  Cloud: ["CloudTrail", "Entra", "BigQuery"],
  Linux: ["SSH", "wtmpdb", "systemd"],
  Registry: ["UserAssist", "RunMRU", "USBSTOR"],
};

export function ReferenceInspector({
  hit,
  query,
  onSearch,
  saved,
}: {
  hit: SearchSummary & Partial<Pick<SearchHit, "pathCount">>;
  saved: boolean;
  query: string;
  onSearch: (query: string) => void;
}) {
  const mac = useIsMac();
  const SaveIcon = saved ? BookmarkCheck : Bookmark;
  const source = RESULT_KINDS[hit.kind];
  const copy = getReferenceCopy(hit);
  const count = hit.pathCount;
  const examples = queryExamples[hit.kind].filter(
    (term) => !hit.title.toLowerCase().includes(term.toLowerCase())
  );
  return (
    <>
      <div className="inspect-heading">
        <ResultIcon kind={hit.kind} url={hit.url} />
        <span>{source.label}</span>
        <button
          className="inspect-save focus-ring"
          aria-label={saved ? "Remove saved reference" : "Save reference"}
          aria-keyshortcuts="Control+S Meta+S"
          title={`${saved ? "Remove from saved" : "Save in this browser"} (${mac ? "⌘" : "Ctrl+"}S)`}
          aria-pressed={saved}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => toggleBookmark(hit.url)}
          type="button"
        >
          <SaveIcon size={15} aria-hidden="true" />
          {saved ? "Saved" : "Save"}
        </button>
      </div>
      <h3>{hit.title}</h3>
      <div className="inspect-meta">
        <span>{categoryLabel(hit.category)}</span>
        {Boolean(count) && (
          <span>
            {count} {source.unit}
            {count === 1 ? "" : "s"}
          </span>
        )}
      </div>
      {hit.description &&
        hit.description.toLowerCase() !== hit.title.toLowerCase() && (
          <p>
            <HighlightedText text={hit.description} query={query} />
          </p>
        )}
      <div className="inspect-code">
        <div>
          <FolderOpen size={14} aria-hidden="true" />
          {copy.kind === "link" ? "Reference link" : copy.label}
        </div>
        <code>
          <HighlightedText text={copy.value} query={query} />
        </code>
      </div>
      {examples.length > 0 && (
        <div className="inspect-suggestions">
          <span>Search {source.label.toLowerCase()}</span>
          <div>
            {examples.map((term) => (
              <button
                key={term}
                type="button"
                className="focus-ring"
                onClick={() => onSearch(term)}
              >
                <Search size={12} aria-hidden="true" />
                {term}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

const pageGuides = {
  cloud: "Check cloud audit coverage, identity changes and data access.",
  containers:
    "Check Docker mounts, image identity and container runtime records.",
  kubernetes:
    "Review audit records, pod status, workload owners and node logs.",
  linux:
    "Find Linux evidence paths, review key fields and compare live and offline shell queries.",
  artifacts:
    "Find where Windows and applications store evidence. Open an artifact for its paths, interpretation and collection steps.",
  registry:
    "Look up Windows Registry keys, value names and their locations in each hive.",
  eventlogs:
    "Look up an event ID, then check its channel, fields and related events.",
  collections:
    "Choose an investigation task to see the artifacts and paths it covers.",
  dashboard:
    "Search the full reference library, expand a row or pick up a saved reference.",
  converter:
    "Import a rule from SigmaHQ or paste YAML to compare queries for different tools.",
  home: "Start a search or browse the main sections of DFIRHub.",
  recent: "Return to references you opened recently in this browser.",
  saved: "Find references you bookmarked in this browser.",
};

export function PageInspector({
  link,
}: {
  link: ReturnType<typeof matchingDestinations>[number];
}) {
  const Icon = pageIcons[link.key];
  return (
    <>
      <div className="inspect-heading">
        <span className="palette-icon" data-source={link.key}>
          <Icon className="size-4" />
        </span>
        Workspace
      </div>
      <h3>{link.label}</h3>
      <p>{pageGuides[link.key]}</p>
      {link.keys.length === 2 && (
        <div className="inspect-code">
          <div>
            <Keyboard size={15} aria-hidden="true" />
            Keyboard shortcut
          </div>
          <p className="inspect-keys">
            Press <kbd>{link.keys[0].toUpperCase()}</kbd> then{" "}
            <kbd>{link.keys[1].toUpperCase()}</kbd> outside search
          </p>
        </div>
      )}
    </>
  );
}
