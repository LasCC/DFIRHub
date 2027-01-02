import { collectionScopes } from "./collectionScopes";
import { getEventFields } from "./eventFields";
import type { EventLogEvent } from "./eventlogs";
import { eventMeaning } from "./eventLogTitles";
import type { KapeTarget } from "./kapefiles";
import type { RegistryArtifact } from "./registry";
import { getHiveInfo } from "./registryHives";

const MAX_CAPTION_LENGTH = 55;
const UNFIT_TEXT = /…|\.{3}|\S{31}/u;
const NON_ALPHANUMERIC = /[^a-z0-9]/gu;

function fits(text: string, title: string): boolean {
  const normalize = (value: string) =>
    value.toLowerCase().replaceAll(NON_ALPHANUMERIC, "");
  return (
    text.length > 0 &&
    text.length <= MAX_CAPTION_LENGTH &&
    !UNFIT_TEXT.test(text) &&
    normalize(text) !== normalize(title)
  );
}

function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
}

const ARTIFACT_CAPTIONS: Record<string, string> = {
  amcache: "Program paths and file hashes",
  anydesk: "Remote session logs",
  blooddesk: "Recent targets and unattended access",
  eventlogs: "Logons, processes and services",
  "eventlogs-rdp": "Remote Desktop sessions",
  j: "NTFS file changes",
  jumplists: "Recent files by application",
  kukuremote: "Remote sessions and Windows startup",
  lnkfilesandjumplists: "File paths and timestamps",
  mft: "NTFS file and folder records",
  powershellconsole: "Command history",
  prefetch: "Run times and launch counts",
  registryhives: "System, user and app hives",
  scheduledtasks: "Task commands and triggers",
  screenconnect: "Session database and settings",
  srum: "App and network usage",
  teamviewerlogs: "Remote session logs",
  windowsdefender: "Detections and quarantine data",
};

const PATH_LABELS: Record<string, string> = {
  Antivirus: "antivirus data path",
  Apps: "application data path",
  Browsers: "browser data path",
  Logs: "log file path",
  P2P: "file sharing path",
};

const HISTORY = /\bhistory\b/iu;
const COOKIES = /\bcookies\b/iu;
const LOGS = /\blogs?\b/iu;
const SETTINGS = /\b(?:config|configuration|settings)\b/iu;

export function artifactCaption(target: KapeTarget): string {
  const caption = ARTIFACT_CAPTIONS[target.slug];
  if (caption) {
    return caption;
  }
  if (target.isCompound) {
    const topic = collectionScopes[target.slug]?.[0];
    return topic && fits(topic, target.name)
      ? topic
      : count(target.referencedTargets.length, "artifact");
  }

  const { category, entries } = target;
  const has = (pattern: RegExp) =>
    entries.some(({ name }) => pattern.test(name));
  if (category === "Browsers" && has(HISTORY) && has(COOKIES)) {
    return "Browsing history and cookies";
  }
  if (category === "Apps") {
    if (has(LOGS)) {
      return has(SETTINGS) ? "Log files and settings" : "Application logs";
    }
    if (has(SETTINGS)) {
      return "Application settings";
    }
  }
  const label = PATH_LABELS[category];
  return label
    ? count(entries.length, label)
    : `${count(entries.length, "path")} to collect`;
}

const REGISTRY_CAPTIONS: Record<string, string> = {
  appcompatcache: "File paths and timestamps",
  "background-activity-moderator-bam": "Last run times by user",
  mountpoints2: "Volumes and shares by user",
  opensavemru: "Files opened or saved",
  opensavepidlmru: "Files opened or saved",
  recentdocs: "Recent files and folders",
  runmru: "Commands in the Run dialog",
  "scheduled-tasks-taskcache": "Task commands and run times",
  typedpaths: "Paths entered in Explorer",
  typedurls: "URLs typed in IE or legacy Edge",
  usbstor: "USB storage device history",
  userassist: "Apps launched from Explorer",
  wordwheelquery: "Explorer search history",
};

const REGISTRY_TOPICS: Record<string, string> = {
  Autoruns: "Startup entries",
  Devices: "Device records",
  "Program Execution": "Program activity",
  "User Activity": "User data",
};

export function registryCaption(artifact: RegistryArtifact): string {
  const caption = REGISTRY_CAPTIONS[artifact.slug];
  if (caption) {
    return caption;
  }
  const { entries, hives } = artifact;
  const value = entries.length === 1 ? entries[0].valueName : undefined;
  if (value && value.length <= 30 && fits(value, artifact.name)) {
    return `Value name: ${value}`;
  }
  // Several entries can describe different values under the same key.
  const fallback =
    entries.length === 1 ? "1 entry" : `${entries.length} entries`;
  const topic = REGISTRY_TOPICS[artifact.category] ?? fallback;
  const location =
    hives.length === 1
      ? getHiveInfo(hives[0]).fileName
      : count(hives.length, "hive");
  return `${topic} in ${location}`;
}

export function eventCaption(event: EventLogEvent): string {
  const caption = eventMeaning(event);
  if (fits(caption, event.channelLabel)) {
    return caption;
  }
  const fields = getEventFields(event).length;
  if (fields > 0) {
    return `${count(fields, "event field")} and queries`;
  }
  return event.maps.some((map) => map.sampleXml)
    ? "Sample event and queries"
    : "PowerShell queries";
}
