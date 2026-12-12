import { getArtifactInsight } from "./artifactInsights";
import { DEFAULT_CONFIG } from "./builder/config";
import {
  buildKapeArguments,
  formatArtifactCommand,
  KAPE_EXECUTABLE,
} from "./builder/kapeCommand";
import { SCENARIO_PRESETS } from "./builder/presets";
import { getEventFields } from "./eventFields";
import { getEventLogInsight } from "./eventLogInsights";
import { getEventBySlug } from "./eventlogs";
import { buildEventQueries } from "./eventQueries";
import type { CodeLanguage } from "./highlightShared";
import type { KapeTargetEntry } from "./kapeEntries";
import { pathParts } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import {
  findCollectionsContaining,
  getResolvedEntries,
  getCategoryCounts,
  getTargetBySlug,
  resolveCompoundReferences,
  referenceName,
} from "./kapefiles";
import { getRegistryArtifactBySlug } from "./registry";
import { getHiveInfo } from "./registryHives";
import { getRegistryInsight } from "./registryInsights";
import { buildRegistryQueries } from "./registryQueries";
import {
  artifactPath,
  categoryPath,
  eventLogPath,
  registryPath,
} from "./routes";
import { backends, getBackend } from "./sigma/backends";
import { getSiteCounts } from "./siteCounts";

type ConsolePathRow = ReturnType<typeof pathParts>;

export interface ConsolePreview {
  slug: string;
  name: string;
  isCompound: boolean;
  rows: ConsolePathRow[];
  summary: string;
  hiddenPathCount: number;
  pathCount: number;
  artifactCount: number;
  collectionCount: number;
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
  topic:
    | "Program execution"
    | "File access"
    | "Logon activity"
    | "Remote access"
    | "Browser activity"
    | "USB devices"
    | "Automatic starts";
}

/** A KAPE target, a registry artifact, or an event ID with a short label. */
type QuestionSource =
  | { artifact: string }
  | { registry: string }
  | { event: string; label: string };

export interface CategoryBar {
  name: string;
  href: string;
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
  /** Hive file or log file the item lives in. */
  location: string;
  answer: string;
  command?: { code: string; language: CodeLanguage };
  count: number;
}

export interface HomepageData {
  totalTargets: number;
  registry: ReferencePreview;
  eventLog: ReferencePreview;
  popular: { name: string; href: string }[];
  consolePreviews: ConsolePreview[];
  questions: QuestionRow[];
  categoryBars: CategoryBar[];
  collection: CollectionPreview;
  builderLines: string[];
  sigma: SigmaPreview;
}

// Most visited reference pages by unique visitors in PostHog, 30 days to 2026-12-12.
const POPULAR_SOURCES: QuestionSource[] = [
  { artifact: "anydesk" },
  { artifact: "eventlogs" },
  { artifact: "chrome" },
  { event: "security/5379", label: "Event 5379" },
];

const CONSOLE_SLUGS = [
  "prefetch",
  "anydesk",
  "eventlogs",
  "srum",
  "kapetriage",
];
const CONSOLE_MAX_ROWS = 3;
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
  topic: QuestionRow["topic"];
}[] = [
  {
    topic: "Program execution",
    question: "Did this program run?",
    note: "Check Prefetch for run times and UserAssist for launches from Explorer. Amcache can show that a file existed, even if it never ran.",
    sources: [
      { artifact: "prefetch" },
      { artifact: "amcache" },
      { registry: "userassist" },
      { registry: "background-activity-moderator-bam" },
      { registry: "appcompatcache" },
    ],
  },
  {
    topic: "File access",
    question: "Which files did the user open?",
    note: "Look for paths and timestamps in Jump Lists and LNK files. Check RecentDocs and OpenSaveMRU for filenames in the registry.",
    sources: [
      { artifact: "jumplists" },
      { artifact: "lnkfilesandjumplists" },
      { artifact: "recyclebin" },
      { registry: "recentdocs" },
      { registry: "opensavemru" },
    ],
  },
  {
    topic: "Logon activity",
    question: "Who logged on, and from where?",
    note: "Compare successful and failed logons in the Security log. For a remote desktop session, check the RDP logs for a source address.",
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
    topic: "Remote access",
    question: "Did someone use remote access software?",
    note: "Check each application's own logs for the times of remote sessions, the connecting device and any file transfers.",
    sources: [
      { artifact: "anydesk" },
      { artifact: "screenconnect" },
      { artifact: "teamviewerlogs" },
    ],
  },
  {
    topic: "Browser activity",
    question: "What did the user browse?",
    note: "Check each browser profile for visited URLs and downloads. Look for cached files that match the time of interest.",
    sources: [
      { artifact: "chrome" },
      { artifact: "edge" },
      { artifact: "firefox" },
      { registry: "typedurls" },
    ],
  },
  {
    topic: "USB devices",
    question: "What was plugged in?",
    note: "Match USB storage devices to connection events. Check MountPoints2 in the user's registry hive for associated volumes.",
    sources: [
      { registry: "usbstor" },
      { registry: "mountpoints2" },
      { event: "partition-diagnostic/1006", label: "1006 USB inserted" },
      { artifact: "usbdeviceslogs" },
    ],
  },
  {
    topic: "Automatic starts",
    question: "What survives a reboot?",
    note: "Check Run keys, services and scheduled tasks for automatic starts. Look for task creation and service installation events.",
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
  return pathParts(entry.path, entry.fileMask);
}

function pickCompoundRows(target: KapeTarget): ConsolePathRow[] {
  const leaves = resolveCompoundReferences(target);
  const featuredRows = COMPOUND_FEATURED_SLUGS.flatMap((slug) => {
    const entry = leaves.find((leaf) => leaf.slug === slug)?.entries[0];
    return entry ? [toPathRow(entry)] : [];
  });
  if (featuredRows.length > 0) {
    return featuredRows.slice(0, CONSOLE_MAX_ROWS);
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
    summary: getArtifactInsight(target.slug)?.proves ?? target.description,
    name: target.name,
    isCompound: target.isCompound,
    rows,
    hiddenPathCount: Math.max(0, pathCount - rows.length),
    pathCount,
    artifactCount: target.isCompound
      ? resolveCompoundReferences(target).length
      : 1,
    collectionCount: findCollectionsContaining(target.slug).length,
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
            href: artifactPath(target.slug),
            kind: "Artifact",
            name: target.name,
          },
        ]
      : [];
  }
  if ("registry" in source) {
    const artifact = getRegistryArtifactBySlug(source.registry);
    return artifact
      ? [
          {
            href: registryPath(artifact.slug),
            kind: "Registry key",
            name: artifact.name,
          },
        ]
      : [];
  }
  const event = getEventBySlug(source.event);
  return event
    ? [
        {
          href: eventLogPath(event.slug),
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
    topic: definition.topic,
  })).filter((row) => row.links.length > 0);
}

function buildCategoryBars(byCategory: Record<string, number>): CategoryBar[] {
  const entries = Object.entries(byCategory).toSorted(
    ([, left], [, right]) => right - left
  );
  const largestCount = entries[0]?.[1] ?? 1;
  return entries.map(([name, count]) => ({
    name,
    href: categoryPath(name),
    count,
    widthPercent: Math.round((count / largestCount) * 100),
  }));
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
  const referenceNames = target.referencedTargets.map(referenceName);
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

function buildSigmaPreview(ruleCount: number): SigmaPreview {
  const featuredBackends = SIGMA_FEATURED_BACKEND_IDS.flatMap((id) => {
    const backend = getBackend(id);
    return backend ? [backend.name] : [];
  });
  return {
    excerpt: SIGMA_EXCERPT,
    credit: "SigmaHQ rule by frack113",
    featuredBackends,
    moreBackendCount: backends.length - featuredBackends.length,
    ruleCount,
    backendCount: backends.length,
  };
}

const REGISTRY_PREVIEW_SLUG = "userassist";
const EVENT_PREVIEW_SLUG = "security/4624";

function buildRegistryPreview(count: number): ReferencePreview {
  const artifact = getRegistryArtifactBySlug(REGISTRY_PREVIEW_SLUG);
  if (!artifact) {
    throw new Error(`Registry artifact ${REGISTRY_PREVIEW_SLUG} not found`);
  }
  const liveQuery = buildRegistryQueries(artifact).find(
    (query) => query.id === "live"
  );
  return {
    answer: getRegistryInsight(artifact.slug)?.answer ?? artifact.summary,
    command: liveQuery,
    count,
    location: getHiveInfo(artifact.hives[0]).fileName,
    name: artifact.name,
  };
}

function buildEventLogPreview(count: number): ReferencePreview {
  const event = getEventBySlug(EVENT_PREVIEW_SLUG);
  if (!event) {
    throw new Error(`Event ${EVENT_PREVIEW_SLUG} not found`);
  }
  const collected = buildEventQueries(event, getEventFields(event)).find(
    (query) => query.id === "collected"
  );
  return {
    answer: getEventLogInsight(event.slug)?.answer ?? event.summary,
    command: collected,
    count,
    location: event.logFile,
    name: `${event.eventId} ${event.title}`,
  };
}

export function getHomepageData(): HomepageData {
  const { totalTargets, registryCount, eventLogCount, sigmaRuleCount } =
    getSiteCounts();
  return {
    totalTargets,
    registry: buildRegistryPreview(registryCount),
    eventLog: buildEventLogPreview(eventLogCount),
    popular: POPULAR_SOURCES.flatMap(resolveQuestionSource),
    consolePreviews: buildConsolePreviews(),
    questions: buildQuestions(),
    categoryBars: buildCategoryBars(getCategoryCounts()),
    collection: buildCollectionPreview(),
    builderLines: buildBuilderLines(),
    sigma: buildSigmaPreview(sigmaRuleCount),
  };
}
