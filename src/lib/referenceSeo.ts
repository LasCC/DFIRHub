import { ARTIFACT_DESCRIPTIONS } from "./artifactDescriptions";
import type { ArtifactEvidence } from "./artifactEvidence";
import type { EventLogInsight } from "./eventLogInsights";
import type { EventLogEvent } from "./eventlogs";
import type { KapeTarget } from "./kapefiles";
import type { RegistryArtifact } from "./registry";
import {
  collapseWhitespace,
  TRAILING_PUNCTUATION_PATTERN,
  truncateAtWord,
} from "./seo";
import { SITE_NAME } from "./site";

const MAX_DESCRIPTION_LENGTH = 158;
const MIN_DESCRIPTION_LENGTH = 100;
const SHORT_DESCRIPTION_EXTENSION = "Free DFIR reference.";
const MAX_TITLE_LENGTH = 60;
const TITLE_BRAND_SUFFIX = ` | ${SITE_NAME}`;
const MIN_CLAUSE_RATIO = 0.6;
const SENTENCE_BREAK_PATTERN = /(?<=[.!?])\s+/u;

function countCollectablePaths(target: KapeTarget): string {
  if (target.isCompound) {
    const count = target.referencedTargets.length;
    return `${count} ${count === 1 ? "target" : "targets"}`;
  }
  const count = target.entries.length;
  return `${count} ${count === 1 ? "path" : "paths"}`;
}

function fitsTitleWithBrand(title: string): boolean {
  return title.length + TITLE_BRAND_SUFFIX.length <= MAX_TITLE_LENGTH;
}

export function buildArtifactTitle(
  target: KapeTarget,
  { mentionsLogs }: ArtifactEvidence
): string {
  if (target.isCompound && target.entries.length === 0) {
    const title = `${target.name} KAPE Collection`;
    return fitsTitleWithBrand(title) ? title : target.name;
  }
  const candidates = [
    ...(mentionsLogs ? [`${target.name} Forensics: Log & File Locations`] : []),
    `${target.name} Forensics: File Locations`,
    `${target.name} Forensic Artifacts`,
    `${target.name} Forensics`,
  ];
  return candidates.find(fitsTitleWithBrand) ?? target.name;
}

function describeCollectionContext(target: KapeTarget, pathCount: string) {
  return target.isCompound
    ? `KAPE collection of ${pathCount} for forensic triage.`
    : `Check ${pathCount} for this Windows artifact with PowerShell.`;
}

const GENERIC_DESCRIPTION_PATTERN = /^(?:a )?target (?:to|that) collects?\b/iu;
const NON_ALPHANUMERIC_PATTERN = /[^a-z0-9]/gu;

function normalizeName(text: string): string {
  return text.toLowerCase().replaceAll(NON_ALPHANUMERIC_PATTERN, "");
}

function buildMeaningfulSummary(target: KapeTarget): string {
  const summary = collapseWhitespace(target.description).replace(
    TRAILING_PUNCTUATION_PATTERN,
    ""
  );
  const isUninformative =
    !summary ||
    normalizeName(summary) === normalizeName(target.name) ||
    GENERIC_DESCRIPTION_PATTERN.test(summary);
  return isUninformative ? "" : summary;
}

const MAX_DESCRIBED_FILES = 4;
const MAX_DESCRIBED_LOCATIONS = 2;
const QUERY_CLOSING = "Includes PowerShell examples.";

function buildInsightDescriptionCandidates(
  target: KapeTarget,
  keyFiles: string[],
  locations: string[],
  proves?: string
): string[] {
  if (!proves) {
    return [];
  }
  const provesStartsWithName = normalizeName(proves).startsWith(
    normalizeName(target.name)
  );
  const leads = provesStartsWithName
    ? [proves]
    : [`${target.name}: ${proves}`, proves];
  const fileCounts = [3, 2, 1].filter((count) => count <= keyFiles.length);
  const details = [
    ...fileCounts.map(
      (count) => ` Key files: ${keyFiles.slice(0, count).join(", ")}.`
    ),
    ...locations.slice(0, 1).map((location) => ` Stored in ${location}.`),
    "",
  ];
  return leads.flatMap((lead) => details.map((detail) => `${lead}${detail}`));
}

function buildEvidenceDescriptionCandidates(
  target: KapeTarget,
  { keyFiles, locations }: ArtifactEvidence,
  proves?: string
): string[] {
  const summary = buildMeaningfulSummary(target);
  const lead = summary ? `${summary}.` : `${target.name} forensics.`;
  const candidates: string[] = buildInsightDescriptionCandidates(
    target,
    keyFiles,
    locations,
    proves
  );

  for (
    let fileCount = Math.min(keyFiles.length, MAX_DESCRIBED_FILES);
    fileCount >= 0;
    fileCount--
  ) {
    for (
      let locationCount = Math.min(locations.length, MAX_DESCRIBED_LOCATIONS);
      locationCount >= 1;
      locationCount--
    ) {
      const filePart =
        fileCount > 0
          ? ` Key files: ${keyFiles.slice(0, fileCount).join(", ")}.`
          : "";
      const locationPart = ` Stored in ${locations.slice(0, locationCount).join(" and ")}.`;
      candidates.push(
        `${lead}${filePart}${locationPart} ${QUERY_CLOSING}`,
        `${lead}${filePart}${locationPart}`
      );
    }
  }
  return candidates;
}

export function buildArtifactDescription(
  target: KapeTarget,
  evidence: ArtifactEvidence,
  proves?: string
): string {
  const descriptionOverride = ARTIFACT_DESCRIPTIONS[target.slug];
  if (descriptionOverride) {
    return descriptionOverride;
  }
  const pathCount = countCollectablePaths(target);

  if (target.entries.length > 0) {
    const fitting = buildEvidenceDescriptionCandidates(
      target,
      evidence,
      proves
    ).find((candidate) => candidate.length <= MAX_DESCRIPTION_LENGTH);
    if (fitting && fitting.length >= MIN_DESCRIPTION_LENGTH) {
      return fitting;
    }
    if (fitting) {
      return `${fitting} ${SHORT_DESCRIPTION_EXTENSION}`;
    }
  }

  const summary = collapseWhitespace(target.description).replace(
    TRAILING_PUNCTUATION_PATTERN,
    ""
  );

  if (!summary) {
    return `Find ${target.name} on Windows, review ${pathCount} and inspect the evidence with PowerShell or built-in Windows tools.`;
  }

  const context = describeCollectionContext(target, pathCount);
  const room = MAX_DESCRIPTION_LENGTH - context.length - 2;
  const lead = truncateAtWord(summary, room);
  const description = `${lead}${lead.endsWith("…") ? "" : "."} ${context}`;
  if (description.length >= MIN_DESCRIPTION_LENGTH) {
    return description;
  }
  const detail = target.isCompound
    ? "Review the included artifacts and their locations."
    : SHORT_DESCRIPTION_EXTENSION;
  return `${description} ${detail}`;
}

function shortenAtClause(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  const clauseEnd = text.slice(0, maxLength + 1).lastIndexOf(", ");
  return clauseEnd > maxLength * MIN_CLAUSE_RATIO
    ? text.slice(0, clauseEnd)
    : truncateAtWord(text, maxLength);
}

export function buildRegistryTitle(artifact: RegistryArtifact): string {
  const candidates = [
    `${artifact.name} Registry Forensic Artifact`,
    `${artifact.name} Registry Artifact`,
  ];
  return candidates.find(fitsTitleWithBrand) ?? artifact.name;
}

function describeWithContext(leads: string[], contexts: string[]): string {
  const fitsWith = (lead: string, context: string) =>
    lead.length + context.length + 2 <= MAX_DESCRIPTION_LENGTH;
  const fittingLead = leads.find((lead) =>
    contexts.some((context) => fitsWith(lead, context))
  );
  const lead = fittingLead ?? leads.at(-1) ?? "";
  const context =
    contexts.find((candidate) => fitsWith(lead, candidate)) ??
    contexts.at(-1) ??
    "";
  const shortenedLead = shortenAtClause(
    lead,
    MAX_DESCRIPTION_LENGTH - context.length - 2
  );
  const separator = shortenedLead.endsWith("…") ? " " : ". ";
  const description = `${shortenedLead}${separator}${context}`;
  return description.length < MIN_DESCRIPTION_LENGTH
    ? `${description} ${SHORT_DESCRIPTION_EXTENSION}`
    : description;
}

export function buildRegistryDescription(
  artifact: RegistryArtifact,
  lede: string
): string {
  const keyCount = artifact.entries.length;
  const keyLabel = `${keyCount} ${keyCount === 1 ? "key" : "keys"}`;
  const hiveLabel = `${artifact.hives.join(", ")} ${artifact.hives.length === 1 ? "hive" : "hives"}`;
  const contexts = [
    `Windows registry artifact: ${keyLabel} in the ${hiveLabel}, what to check and how to read them with reg query.`,
    `${keyLabel} in the ${hiveLabel}, with reg query and PowerShell to read them.`,
    `${keyLabel} in the ${hiveLabel}.`,
  ];
  // Prefer the analyst summary over the batch file text ("Displays ...").
  const summary = collapseWhitespace(lede).replace(
    TRAILING_PUNCTUATION_PATTERN,
    ""
  );

  if (!summary) {
    return truncateAtWord(
      `${artifact.name} ${contexts[0]} Free DFIR reference.`,
      MAX_DESCRIPTION_LENGTH
    );
  }

  const [firstSentence] = summary.split(SENTENCE_BREAK_PATTERN);
  const leads = [summary, firstSentence].map((text) => {
    const sentence = text.replace(TRAILING_PUNCTUATION_PATTERN, "");
    // "UserAssist: UserAssist shows ..." reads badly; keep one name.
    return sentence.startsWith(artifact.name)
      ? sentence
      : `${artifact.name}: ${sentence}`;
  });
  return describeWithContext(leads, contexts);
}

// Some upstream descriptions are full paragraphs or repeat the channel name.
const SHORT_EVENT_TITLES: Record<string, string> = {
  "application/1": "Endpoint security alerts",
  "application/103": "F-Secure malware detection",
  "powershell/4104": "Script block logging",
  "powershellcore/4104": "Script block logging",
  "security/4698": "Scheduled task created",
  "security/4720": "User account created",
  "security/4738": "User account changed",
  "security/5154": "Windows Filtering Platform allowed a listener",
  "security/5159": "Windows Filtering Platform blocked a port bind",
  "symantec-endpoint-protection-client/100": "Management server online",
  "symantec-endpoint-protection-client/101": "Management server unreachable",
  "symantec-endpoint-protection-client/129": "File reputation check timed out",
  "symantec-endpoint-protection-client/202": "Management server online",
  "sysmon/19": "WMI event filter",
  "sysmon/20": "WMI event consumer",
  "sysmon/21": "WMI filter-consumer binding",
  "terminalservices-gateway/200": "Gateway access authorized",
  "terminalservices-gateway/300": "Resource access authorized",
  "windows-defender/1005": "Antimalware scan failed",
  "windows-defender/1006": "Threat detected",
  "windows-defender/1008": "Threat remediation failed",
  "windows-defender/1013": "Threat history deleted",
  "windows-defender/1116": "Threat detected",
  "windows-defender/1117": "Threat remediation action taken",
  "wpd-mtpclassdriver/1005": "Mobile device connected via MTP",
};

export function eventMeaning(event: EventLogEvent): string {
  return SHORT_EVENT_TITLES[event.slug] ?? event.title;
}

export function buildEventLogTitle(event: EventLogEvent): string {
  return `Event ID ${event.eventId}: ${eventMeaning(event)} (${event.channelLabel})`;
}

function describeEventLogFields(fieldCount: number): string {
  return fieldCount === 0
    ? "The event"
    : `${fieldCount} ${fieldCount === 1 ? "field" : "fields"}`;
}

export function buildEventLogDescription(
  event: EventLogEvent,
  fieldCount: number,
  insight?: EventLogInsight
): string {
  if (insight) {
    return truncateAtWord(insight.answer, MAX_DESCRIPTION_LENGTH);
  }
  const lead = `${event.channelLabel} event ID ${event.eventId}: ${collapseWhitespace(event.title).replace(TRAILING_PUNCTUATION_PATTERN, "")}`;
  const fields = describeEventLogFields(fieldCount);
  const contexts = event.maps.some((map) => map.sampleXml)
    ? [
        `${fields} in ${event.logFile} explained, a sample event and PowerShell to find it.`,
        `${fields} in ${event.logFile} explained, with a sample event.`,
      ]
    : [`${fields} in ${event.logFile} explained, with a PowerShell query.`];
  // Long channel names also occur in the log filename. Preserve the ID and meaning.
  contexts.push(`Logged in ${event.logFile}.`, "Includes a PowerShell query.");
  return describeWithContext([lead], contexts);
}

const EVENT_COMPARISONS: Partial<
  Record<number, { title: string; description: string }>
> = {
  21: {
    title: "Event ID 21: Sysmon, Remote Desktop and Symantec",
    description:
      "Event ID 21 can mean a WMI filter binding in Sysmon, a successful session logon in Remote Desktop Services, or a canceled scan in Symantec.",
  },
  4104: {
    title: "Event ID 4104: PowerShell script block logging",
    description:
      "Event ID 4104 records script block text. Windows PowerShell uses Microsoft-Windows-PowerShell/Operational. PowerShell 7 uses PowerShellCore/Operational.",
  },
};

export function buildEventLogChooserCopy(
  eventId: number,
  events: EventLogEvent[]
) {
  const comparison = EVENT_COMPARISONS[eventId];
  if (comparison) {
    return { ...comparison, intro: comparison.description };
  }
  const channels = events
    .map((event) => `${event.channelLabel} (${eventMeaning(event)})`)
    .join(", ");
  const summary = `Windows event ID ${eventId} is used by ${events.length} event logs: ${channels}.`;
  const withPrompt = `${summary} Choose a log to see its fields and queries.`;
  return {
    title: `Event ID ${eventId} in ${events.length} Windows Event Logs`,
    description:
      withPrompt.length <= MAX_DESCRIPTION_LENGTH
        ? withPrompt
        : truncateAtWord(summary, MAX_DESCRIPTION_LENGTH),
    intro:
      "Multiple logs use this event ID. Match the log name in Event Viewer or the name of your .evtx file.",
  };
}
