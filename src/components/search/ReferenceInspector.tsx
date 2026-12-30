import {
  Bookmark,
  BookmarkCheck,
  FolderOpen,
  Link2,
  Search,
} from "lucide-react";

import { toggleBookmark } from "@/components/reference/library";
import { useIsMac } from "@/hooks/useIsMac";
import { categoryLabel, RESULT_KINDS } from "@/lib/references";
import type { SearchSummary } from "@/lib/references";

import { HighlightedText } from "./HighlightedText";
import type { SearchHit } from "./pagefindClient";
import type { matchingDestinations } from "./searchActions";
import { getReferenceCopy } from "./searchActions";
import { PageIcon, ResultIcon } from "./SearchSources";

const queryExamples = {
  "AI Framework": ["ARTEX", "Cairn", "CyberStrikeAI"],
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
  const category = categoryLabel(hit.category);
  const copy = getReferenceCopy(hit);
  const LocationIcon = copy.kind === "link" ? Link2 : FolderOpen;
  const count = hit.pathCount;
  const examples = queryExamples[hit.kind].filter(
    (term) => !hit.title.toLowerCase().includes(term.toLowerCase())
  );
  return (
    <>
      <div className="inspect-title">
        <ResultIcon hit={hit} />
        <div className="min-w-0">
          <h3>{hit.title}</h3>
          <div className="inspect-meta">
            <span>{source.singular}</span>
            {category && category !== source.singular && (
              <span>{category}</span>
            )}
          </div>
        </div>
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
      <div className="inspect-code">
        <div>
          <LocationIcon size={14} aria-hidden="true" />
          {copy.kind === "link"
            ? "Reference link"
            : copy.label[0].toUpperCase() + copy.label.slice(1)}
          {Boolean(count) && (
            <span className="ml-auto tabular-nums">
              {count} {source.unit}
              {count === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <code>
          <HighlightedText text={copy.value} query={query} wrapPath />
        </code>
      </div>
      {hit.description &&
        hit.description.toLowerCase() !== hit.title.toLowerCase() && (
          <p>
            <HighlightedText text={hit.description} query={query} />
          </p>
        )}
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
  "ai-framework":
    "Match agent sessions to tool calls and independent host or network evidence.",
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
  return (
    <>
      <div className="inspect-title">
        <PageIcon page={link.key} />
        <div>
          <h3>{link.label}</h3>
          <div className="inspect-meta">Workspace</div>
        </div>
      </div>
      <p>{pageGuides[link.key]}</p>
    </>
  );
}
