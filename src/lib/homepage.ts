import { getEventBySlug } from "./eventlogs";
import { getTargetBySlug } from "./kapefiles";
import { getRegistryArtifactBySlug } from "./registry";
import { artifactPath, eventLogPath, registryPath } from "./routes";
import { backends } from "./sigma/backends";

interface QuestionLink {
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

const POPULAR_SOURCES: QuestionSource[] = [
  { artifact: "prefetch" },
  { registry: "userassist" },
  { event: "security/4624", label: "Event 4624" },
  { artifact: "amcache" },
  { artifact: "anydesk" },
  { artifact: "screenconnect" },
  { artifact: "teamviewerlogs" },
  { artifact: "chrome" },
  { artifact: "srum" },
  { artifact: "eventlogs" },
  { artifact: "jumplists" },
];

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

export function getHomepageData() {
  return {
    popular: POPULAR_SOURCES.flatMap(resolveQuestionSource),
    questions: buildQuestions(),
    backendCount: backends.length,
  };
}
