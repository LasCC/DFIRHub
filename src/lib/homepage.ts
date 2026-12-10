import sigmaMeta from "../../public/sigma-rules/meta.json";
import { DEFAULT_CONFIG } from "./builder/config";
import {
  buildKapeArguments,
  formatArtifactCommand,
  KAPE_EXECUTABLE,
} from "./builder/kapeCommand";
import { SCENARIO_PRESETS } from "./builder/presets";
import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { loadEventLogEvents } from "./eventlogs";
import { buildEventQueries } from "./eventQueries";
import type { KapeTargetEntry } from "./kapeEntries";
import { joinPathAndMask } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import {
  findCollectionsContaining,
  getResolvedEntries,
  getIndividualTargets,
  getStats,
  getTargetBySlug,
  loadAllTargets,
  resolveCompoundReferences,
} from "./kapefiles";
import { loadRegistryArtifacts } from "./registry";
import { getRegistryInsight } from "./registryInsights";
import { buildRegistryQueries, toLivePath } from "./registryQueries";
import { backends } from "./sigma/backends";

export interface ConsolePathRow {
  directory: string;
  mask: string | null;
}

export interface ConsolePreview {
  slug: string;
  name: string;
  isCompound: boolean;
  rows: ConsolePathRow[];
  hiddenPathCount: number;
  pathCount: number;
  artifactCount: number;
  collectionCount: number;
  kapeName: string;
  command: string;
}

export interface QuestionLink {
  name: string;
  href: string;
  /** What the link opens, shown as a tooltip on the chip. */
  kind: string;
}

export interface QuestionRow {
  question: string;
  note: string;
  links: QuestionLink[];
}

/** A KAPE target, a registry artifact, or an event ID with a short label. */
type QuestionSource =
  | { artifact: string }
  | { registry: string }
  | { event: string; label: string };

export interface CategoryBar {
  name: string;
  slug: string;
  count: number;
  widthPercent: number;
}

export interface CollectionPreview {
  name: string;
  featured: string[];
  moreCount: number;
  artifactCount: number;
  pathCount: number;
}

export interface SigmaPreview {
  excerpt: string;
  credit: string;
  featuredBackends: string[];
  moreBackendCount: number;
  ruleCount: number;
  backendCount: number;
}

export interface ReferencePreview {
  name: string;
  href: string;
  /** Hive file or log file the item lives in. */
  location: string;
  answer: string;
  command: string;
  count: number;
}

export type HomeSearchKind = "Artifact" | "Registry" | "Event";

/** One row of the home search. Short keys keep the inlined index small. */
export interface HomeSearchItem {
  /** Name */
  n: string;
  /** Link */
  h: string;
  /** What the link opens */
  k: HomeSearchKind;
  /** Where the evidence lives: a path, a registry key or a log file */
  w: string;
  /** Extra text to match: description, category, event ID */
  t: string;
}

export interface HomepageData {
  totalTargets: number;
  registry: ReferencePreview;
  eventLog: ReferencePreview;
  distinctPathCount: number;
  consolePreviews: ConsolePreview[];
  questions: QuestionRow[];
  categoryBars: CategoryBar[];
  collection: CollectionPreview;
  builderLines: string[];
  sigma: SigmaPreview;
}

const CONSOLE_SLUGS = [
  "prefetch",
  "anydesk",
  "eventlogs",
  "srum",
  "kapetriage",
];
const CONSOLE_MAX_ROWS = 5;
const COMPOUND_FEATURED_SLUGS = [
  "eventlogs",
  "prefetch",
  "amcache",
  "srum",
  "jumplists",
];

const COLLECTION_SLUG = "kapetriage";
const COLLECTION_FEATURED_NAMES = [
  "eventlogs",
  "evidenceofexecution",
  "registryhives",
  "lnkfilesandjumplists",
];

const BUILDER_PRESET_ID = "ransomware";
const POWERSHELL_LINE_CONTINUATION = " `";

const SIGMA_FEATURED_BACKEND_IDS = ["splunk", "esql", "kusto", "log_scale"];

const SIGMA_EXCERPT = `title: Remote Access Tool - AnyDesk Execution
logsource:
    category: process_creation
    product: windows
detection:
    selection:
        - Image|endswith:
              - '\\AnyDesk.exe'
              - '\\AnyDeskMSI.exe'
        - Description: AnyDesk
        - Product: AnyDesk
        - Company: AnyDesk Software GmbH
    condition: selection`;

const QUESTION_DEFINITIONS: {
  question: string;
  note: string;
  sources: QuestionSource[];
}[] = [
  {
    question: "Did this program run?",
    note: "Prefetch, UserAssist and BAM record execution. Amcache and ShimCache can still show a program after someone deletes it.",
    sources: [
      { artifact: "prefetch" },
      { artifact: "amcache" },
      { registry: "userassist" },
      { registry: "background-activity-moderator-bam" },
      { registry: "appcompatcache" },
    ],
  },
  {
    question: "Which files did the user open?",
    note: "Jump lists and LNK files list recent files with timestamps. RecentDocs and OpenSaveMRU keep the names in the registry.",
    sources: [
      { artifact: "jumplists" },
      { artifact: "lnkfilesandjumplists" },
      { artifact: "recyclebin" },
      { registry: "recentdocs" },
      { registry: "opensavemru" },
    ],
  },
  {
    question: "Who logged on, and from where?",
    note: "The Security log records every logon and failure. The RDP logs add the address it came from.",
    sources: [
      { event: "security/4624", label: "4624 Logon" },
      { event: "security/4625", label: "4625 Failed logon" },
      {
        event: "terminalservices-remoteconnectionmanager/1149",
        label: "1149 RDP connection",
      },
      { artifact: "eventlogs" },
      { artifact: "eventlogs-rdp" },
    ],
  },
  {
    question: "Did someone use remote access software?",
    note: "Attackers often reuse the tools IT already trusts. Each of these keeps its own logs.",
    sources: [
      { artifact: "anydesk" },
      { artifact: "screenconnect" },
      { artifact: "teamviewerlogs" },
    ],
  },
  {
    question: "What did the user browse?",
    note: "Browser profiles hold history, downloads and cache for every user on the host.",
    sources: [
      { artifact: "chrome" },
      { artifact: "edge" },
      { artifact: "firefox" },
      { registry: "typedurls" },
    ],
  },
  {
    question: "What was plugged in?",
    note: "Windows remembers each USB device that connected, with the first and last time, and which user opened it.",
    sources: [
      { registry: "usbstor" },
      { registry: "mountpoints2" },
      { event: "partition-diagnostic/1006", label: "1006 USB inserted" },
      { artifact: "usbdeviceslogs" },
    ],
  },
  {
    question: "What survives a reboot?",
    note: "Run keys, services and scheduled tasks keep attacker code alive after a restart. Windows logs when a task or service is created.",
    sources: [
      { registry: "run-ntuser" },
      { registry: "run-system" },
      { event: "security/4698", label: "4698 Task created" },
      { event: "system/7045", label: "7045 Service installed" },
      { artifact: "scheduledtasks" },
    ],
  },
];

function toPathRow(entry: KapeTargetEntry): ConsolePathRow {
  if (!entry.fileMask) {
    return { directory: entry.path, mask: null };
  }
  return {
    directory: joinPathAndMask(entry.path, entry.fileMask).slice(
      0,
      -entry.fileMask.length
    ),
    mask: entry.fileMask,
  };
}

function pickCompoundRows(target: KapeTarget): ConsolePathRow[] {
  const leaves = resolveCompoundReferences(target);
  const featuredRows = COMPOUND_FEATURED_SLUGS.flatMap((slug) => {
    const entry = leaves.find((leaf) => leaf.slug === slug)?.entries[0];
    return entry ? [toPathRow(entry)] : [];
  });
  if (featuredRows.length > 0) {
    return featuredRows;
  }
  return getResolvedEntries(target).slice(0, CONSOLE_MAX_ROWS).map(toPathRow);
}

function buildConsolePreview(target: KapeTarget): ConsolePreview {
  const pathCount = getResolvedEntries(target).length;
  const rows = target.isCompound
    ? pickCompoundRows(target)
    : target.entries.slice(0, CONSOLE_MAX_ROWS).map(toPathRow);

  return {
    slug: target.slug,
    name: target.name,
    isCompound: target.isCompound,
    rows,
    hiddenPathCount: Math.max(0, pathCount - rows.length),
    pathCount,
    artifactCount: target.isCompound
      ? resolveCompoundReferences(target).length
      : 1,
    collectionCount: findCollectionsContaining(target.slug).length,
    kapeName: target.kapeName,
    command: formatArtifactCommand({ kapeName: target.kapeName }),
  };
}

function buildConsolePreviews(): ConsolePreview[] {
  return CONSOLE_SLUGS.flatMap((slug) => {
    const target = getTargetBySlug(slug);
    return target ? [buildConsolePreview(target)] : [];
  });
}

function resolveQuestionSource(source: QuestionSource): QuestionLink[] {
  if ("artifact" in source) {
    const target = getTargetBySlug(source.artifact);
    return target
      ? [
          {
            href: `/artifact/${target.slug}`,
            kind: "Artifact",
            name: target.name,
          },
        ]
      : [];
  }
  if ("registry" in source) {
    const artifact = loadRegistryArtifacts().find(
      (item) => item.slug === source.registry
    );
    return artifact
      ? [
          {
            href: `/registry/${artifact.slug}`,
            kind: "Registry key",
            name: artifact.name,
          },
        ]
      : [];
  }
  const event = loadEventLogEvents().find((item) => item.slug === source.event);
  return event
    ? [
        {
          href: `/eventlogs/${event.slug}`,
          kind: `${event.channelLabel} event`,
          name: source.label,
        },
      ]
    : [];
}

function buildQuestions(): QuestionRow[] {
  return QUESTION_DEFINITIONS.map((definition) => ({
    links: definition.sources.flatMap(resolveQuestionSource),
    note: definition.note,
    question: definition.question,
  })).filter((row) => row.links.length > 0);
}

function buildCategoryBars(): CategoryBar[] {
  const entries = Object.entries(getStats().byCategory).toSorted(
    ([, left], [, right]) => right - left
  );
  const largestCount = entries[0]?.[1] ?? 1;
  return entries.map(([name, count]) => ({
    name,
    slug: name.toLowerCase(),
    count,
    widthPercent: Math.round((count / largestCount) * 100),
  }));
}

function toReferenceName(reference: string): string {
  const fileName = reference.split(/[/\\]/).at(-1) ?? reference;
  return fileName.replace(/\.tkape$/, "").replace(/^!/, "");
}

function buildCollectionPreview(): CollectionPreview {
  const target = getTargetBySlug(COLLECTION_SLUG);
  if (!target) {
    return {
      name: "KapeTriage",
      featured: [],
      moreCount: 0,
      artifactCount: 0,
      pathCount: 0,
    };
  }
  const referenceNames = target.referencedTargets.map(toReferenceName);
  const featuredFromPreference = COLLECTION_FEATURED_NAMES.flatMap(
    (preferred) =>
      referenceNames.filter((name) => name.toLowerCase() === preferred)
  );
  const featured =
    featuredFromPreference.length > 0
      ? featuredFromPreference
      : referenceNames.slice(0, COLLECTION_FEATURED_NAMES.length);

  return {
    name: target.name,
    featured,
    moreCount: Math.max(0, referenceNames.length - featured.length),
    artifactCount: resolveCompoundReferences(target).length,
    pathCount: getResolvedEntries(target).length,
  };
}

function groupArgumentsBySwitch(argumentsList: string[]): string[][] {
  const groups: string[][] = [];
  for (const argument of argumentsList) {
    if (argument.startsWith("--") || groups.length === 0) {
      groups.push([argument]);
    } else {
      groups.at(-1)?.push(argument);
    }
  }
  return groups;
}

function buildBuilderLines(): string[] {
  const preset = SCENARIO_PRESETS.find(
    (candidate) => candidate.id === BUILDER_PRESET_ID
  );
  if (!preset) {
    return [];
  }
  const groups = groupArgumentsBySwitch(
    buildKapeArguments({
      ...DEFAULT_CONFIG,
      container: "vhdx",
      modules: preset.modules,
      targets: preset.targets,
    })
  );
  const lastIndex = groups.length - 1;
  return groups.map((group, index) => {
    const prefix = index === 0 ? `${KAPE_EXECUTABLE} ` : "  ";
    const suffix = index < lastIndex ? POWERSHELL_LINE_CONTINUATION : "";
    return `${prefix}${group.join(" ")}${suffix}`;
  });
}

function buildSigmaPreview(): SigmaPreview {
  const featuredBackends = SIGMA_FEATURED_BACKEND_IDS.flatMap((id) => {
    const backend = backends.find((candidate) => candidate.id === id);
    return backend ? [backend.name] : [];
  });
  return {
    excerpt: SIGMA_EXCERPT,
    credit: "SigmaHQ rule by frack113",
    featuredBackends,
    moreBackendCount: backends.length - featuredBackends.length,
    ruleCount: sigmaMeta.ruleCount,
    backendCount: backends.length,
  };
}

function countDistinctPaths(): number {
  const paths = loadAllTargets().flatMap((target) =>
    target.entries.map((entry) => entry.path.toLowerCase())
  );
  return new Set(paths).size;
}

export function getSiteCounts(): {
  totalTargets: number;
  distinctPathCount: number;
  registryCount: number;
  eventLogCount: number;
  sigmaRuleCount: number;
} {
  return {
    totalTargets: getStats().total,
    distinctPathCount: countDistinctPaths(),
    registryCount: loadRegistryArtifacts().length,
    eventLogCount: loadEventLogEvents().length,
    sigmaRuleCount: sigmaMeta.ruleCount,
  };
}

const REGISTRY_PREVIEW_SLUG = "userassist";
const EVENT_PREVIEW_SLUG = "security/4624";

function buildRegistryPreview(): ReferencePreview {
  const artifacts = loadRegistryArtifacts();
  const artifact = artifacts.find(
    (item) => item.slug === REGISTRY_PREVIEW_SLUG
  );
  if (!artifact) {
    throw new Error(`Registry artifact ${REGISTRY_PREVIEW_SLUG} not found`);
  }
  const [liveQuery] = buildRegistryQueries(artifact);
  return {
    answer: getRegistryInsight(artifact.slug)?.answer ?? artifact.summary,
    command: liveQuery?.code ?? "",
    count: artifacts.length,
    href: `/registry/${artifact.slug}`,
    location: "NTUSER.DAT",
    name: artifact.name,
  };
}

function buildEventLogPreview(): ReferencePreview {
  const events = loadEventLogEvents();
  const event = events.find((item) => item.slug === EVENT_PREVIEW_SLUG);
  if (!event) {
    throw new Error(`Event ${EVENT_PREVIEW_SLUG} not found`);
  }
  const collected = buildEventQueries(event, getEventFields(event)).find(
    (query) => query.label.includes("collected")
  );
  return {
    answer: getEventLogInsight(event.slug)?.answer ?? event.summary,
    command: collected?.code ?? "",
    count: events.length,
    href: `/eventlogs/${event.slug}`,
    location: event.logFile,
    name: `${event.eventId} ${event.title}`,
  };
}

// Prefer a current Windows path over the XP-era profile folder.
const LEGACY_PROFILE_PATTERN = /documents and settings/iu;

function describeTargetLocation(target: KapeTarget): string {
  const first =
    target.entries.find((entry) => !LEGACY_PROFILE_PATTERN.test(entry.path)) ??
    target.entries[0];
  if (!first) {
    return "";
  }
  return first.fileMask
    ? joinPathAndMask(first.path, first.fileMask)
    : first.path;
}

export function buildHomeSearchIndex(): HomeSearchItem[] {
  const artifacts: HomeSearchItem[] = getIndividualTargets().map((target) => ({
    h: `/artifact/${target.slug}`,
    k: "Artifact",
    n: target.name,
    t: `${target.category} ${target.description ?? ""}`,
    w: describeTargetLocation(target),
  }));
  const registry: HomeSearchItem[] = loadRegistryArtifacts().map((artifact) => {
    const [first] = artifact.entries;
    return {
      h: `/registry/${artifact.slug}`,
      k: "Registry",
      n: artifact.name,
      t: artifact.category,
      w: first ? (toLivePath(first) ?? first.keyPath) : "",
    };
  });
  const events: HomeSearchItem[] = loadEventLogEvents().map((event) => ({
    h: `/eventlogs/${event.slug}`,
    k: "Event",
    n: `${event.eventId} ${event.title}`,
    t: `${event.eventId} ${event.channelLabel}`,
    w: event.logFile,
  }));
  return [...artifacts, ...registry, ...events];
}

export function getHomepageData(): HomepageData {
  return {
    totalTargets: getStats().total,
    registry: buildRegistryPreview(),
    eventLog: buildEventLogPreview(),
    distinctPathCount: countDistinctPaths(),
    consolePreviews: buildConsolePreviews(),
    questions: buildQuestions(),
    categoryBars: buildCategoryBars(),
    collection: buildCollectionPreview(),
    builderLines: buildBuilderLines(),
    sigma: buildSigmaPreview(),
  };
}
