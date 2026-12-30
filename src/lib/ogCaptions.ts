import { collectionScopes } from "./collectionScopes";
import { getEventFields } from "./eventFields";
import type { EventLogEvent } from "./eventlogs";
import type { KapeTarget } from "./kapefiles";
import { eventMeaning } from "./referenceSeo";
import type { RegistryArtifact } from "./registry";
import { getHiveInfo } from "./registryHives";
import { collapseWhitespace, TRAILING_PUNCTUATION_PATTERN } from "./seo";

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

const EVENT_CAPTIONS: Record<string, string> = {
  "application/0": "Quick Assist or Windows Script Host",
  "application/30": "ScreenConnect host ended the session",
  "application/10002": "Application or service shutdown",
  "application-experience-program-telemetry/500": "Program compatibility fix",
  "application-experience-program-telemetry/505": "Program compatibility fix",
  "bits-client/64": "BITS job launch failed",
  "devicesetupmanager-admin/100": "Device setup service starting",
  "devicesetupmanager-admin/101": "Device setup service stopping",
  "grouppolicy/4017": "LDAP connection to Active Directory",
  "kaspersky-security/3203": "Threat detected",
  "ntfs/9": "Volume bitmap validation",
  "ntfs/10": "Volume allocation analysis",
  "oalerts/300": "Office alert",
  "security/4611": "Trusted logon process registered",
  "security/4672": "Special privileges assigned",
  "security/4688": "Process created",
  "security/4716": "Trusted domain details changed",
  "security/4733": "Member removed from a local security group",
  "security/4777": "Domain controller rejected credentials",
  "security/4797": "Check for a blank password",
  "security/4799": "Local security group members enumerated",
  "security/5158": "Local port bind permitted",
  "smbclient-connectivity/30806": "SMB session restored",
  "symantec-endpoint-protection-client/80": "Virus definitions failed to load",
  "sysmon/21": "WMI filter and consumer binding",
  "sysmon/28": "File deletion blocked",
  "system/55": "Corrupt MFT record",
  "system/1500": "Computer Group Policy processed",
  "system/7045": "Service installed",
  "terminalservices-localsessionmanager/39":
    "Session disconnected by another session",
  "terminalservices-localsessionmanager/40": "Session disconnect reason",
  "terminalservices-rdpclient/1102": "RDP multi-transport connection initiated",
  "terminalservices-rdpclient/1103":
    "RDP multi-transport connection established",
  "terminalservices-rdpclient/1105": "RDP multi-transport connection ended",
  "windows-defender/1011": "Item deleted from quarantine",
  "windows-defender/1134": "Attack surface reduction audit",
  "windows-firewall-with-advanced-security-firewall/2004":
    "Firewall exception added",
  "windows-firewall-with-advanced-security-firewall/2005":
    "Firewall exception changed",
  "windows-firewall-with-advanced-security-firewall/2006":
    "Firewall exception removed",
  "windows-firewall-with-advanced-security-firewall/2011":
    "Blocked app notification failed",
};

const EVENT_PREFIX =
  /^(?:Remote Desktop Services: |(?:Warning|Error|Update) - )/u;

export function eventCaption(event: EventLogEvent): string {
  const meaning = EVENT_CAPTIONS[event.slug] ?? eventMeaning(event);
  const caption = collapseWhitespace(meaning)
    .replace(EVENT_PREFIX, "")
    .replace(TRAILING_PUNCTUATION_PATTERN, "");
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
