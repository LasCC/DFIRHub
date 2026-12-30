import { ARTIFACT_DESCRIPTIONS } from "./artifactDescriptions";
import type { ArtifactEvidence } from "./artifactEvidence";
import { EVENT_COMPARISONS } from "./eventLogComparisons";
import type { EventLogEvent } from "./eventlogs";
import { joinPathAndMask } from "./kapeEntries";
import type { KapeTarget } from "./kapefiles";
import { referenceName } from "./kapefiles";
import { isNtfsMetadata } from "./lockedFiles";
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
const FILE_LIST = new Intl.ListFormat("en");

function buildInsightDescriptionCandidates(
  target: KapeTarget,
  keyFiles: string[],
  locations: string[],
  proves?: string
): string[] {
  if (!proves) {
    return [];
  }
  // Keep the first complete sentence when the full interpretation is long.
  const answer =
    proves.length <= MAX_DESCRIPTION_LENGTH
      ? proves
      : proves.split(SENTENCE_BREAK_PATTERN)[0];
  const leads = normalizeName(answer).includes(normalizeName(target.name))
    ? [answer]
    : [`${target.name} forensics. ${answer}`, answer];
  const fileCounts = [3, 2, 1].filter((count) => count <= keyFiles.length);
  const details = [
    ...fileCounts.map(
      (count) => ` Look for ${FILE_LIST.format(keyFiles.slice(0, count))}.`
    ),
    ...locations.slice(0, 1).map((location) => ` Check ${location}.`),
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
          ? ` Look for ${FILE_LIST.format(keyFiles.slice(0, fileCount))}.`
          : "";
      const paths = locations.slice(0, locationCount).join(" and ");
      candidates.push(
        `${lead}${filePart} Check ${paths} with PowerShell.`,
        `${lead}${filePart} Check ${paths}.`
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
  const [first] = target.entries;
  if (first && !proves && isNtfsMetadata(first)) {
    const path = joinPathAndMask(first.path, first.fileMask);
    return `Export ${path} from a Windows disk image. Record the source volume and use PowerShell to hash the exported NTFS metadata.`;
  }
  if (first) {
    const fitting = buildEvidenceDescriptionCandidates(
      target,
      evidence,
      proves
    ).find((candidate) => candidate.length <= MAX_DESCRIPTION_LENGTH);
    if (fitting) {
      return fitting;
    }
  }

  const count = countCollectablePaths(target);
  if (target.isCompound) {
    const lead = `Review file paths for ${count} in the ${target.name} KAPE collection`;
    const names = target.referencedTargets.slice(0, 3).map(referenceName);
    while (names.length) {
      const description = `${lead}, including ${FILE_LIST.format(names)}.`;
      if (description.length <= MAX_DESCRIPTION_LENGTH) {
        return description;
      }
      names.pop();
    }
    return `${lead}.`;
  }
  return `Check ${count} for ${target.name} evidence on Windows with PowerShell.`;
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

export { buildEventLogDescription } from "./eventLogDescriptions";
export { buildEventLogTitle, eventMeaning } from "./eventLogTitles";

const EVENT_COMPARISON_TITLES: Partial<Record<number, string>> = {
  21: "Event ID 21: Sysmon, Remote Desktop and Symantec",
  2039: "Event ID 2039: Cisco VPN connection established",
  2086: "Event ID 2086: Cisco VPN client address",
  4104: "Event ID 4104: PowerShell script block logging",
};

export function buildEventLogChooserCopy(
  eventId: number,
  events: EventLogEvent[]
) {
  const title =
    EVENT_COMPARISON_TITLES[eventId] ??
    `Event ID ${eventId} in ${events.length} Windows event logs`;
  const description =
    EVENT_COMPARISONS[eventId] ??
    `Compare event ID ${eventId} across ${events.length} Windows logs. Match the channel and .evtx filename before you interpret the fields or run a query.`;
  return { title, description, intro: description };
}
