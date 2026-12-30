import type { EventLogInsight } from "./eventLogInsights";
import type { EventLogEvent, EventLogMap } from "./eventlogs";

/**
 * The fields that an event writes, read from its sample XML. This is what an
 * analyst sees in Event Viewer or any SIEM, whatever tool parsed the log.
 */
export interface EventField {
  name: string;
  /** Value in the sample event. Empty when the sample has no value. */
  sample: string;
  /** Named by the event map or the insight text: shown first. */
  isKey: boolean;
  /** Position of the first mention in the insight, for ordering. */
  insightRank: number;
}

// <Data Name="X">value</Data>, <Data Name="X"/> and the manifest form <data name="X" inType=.../>
// Truncated samples can omit </Data> before the next field (PowerShellCore 4104).
const NAMED_DATA_PATTERN =
  /<data\s+name="(?<name>[^"]+)"[^>]*?(?:\/>|>(?<value>[\s\S]*?)(?:<\/data>|(?=<data\s+name=")))/giu;
const USER_DATA_PATTERN =
  /<UserData>\s*<(?<wrapper>[\w:.-]+)[^>]*>(?<body>[\s\S]*?)<\/\k<wrapper>>/u;
const LEAF_ELEMENT_PATTERN =
  /<(?<name>[\w:.-]+)(?:\s[^>]*)?(?:\/>|>(?<value>[^<]*)<\/\k<name>>)/gu;
const XPATH_NAME_PATTERN = /@Name=["'](?<name>[^"']+)["']/u;
const XPATH_USER_DATA_PATTERN = /\/UserData\/[^/]+\/(?<name>[\w:.-]+)$/u;
const WORD_PATTERN = /[A-Za-z][\w]*/gu;
const SAMPLE_EVENT_ID_PATTERN =
  /<EventID(?:\s[^>]*)?>\s*(?<id>\d+)\s*<\/EventID>/iu;

/** Some map examples were copied from another event. Keep the XML as source
 * material, but never use its values as evidence for the requested ID. */
export function mismatchedSampleId(event: EventLogEvent, map: EventLogMap) {
  const id = map.sampleXml.match(SAMPLE_EVENT_ID_PATTERN)?.groups?.id;
  return id && Number(id) !== event.eventId ? Number(id) : undefined;
}

const XML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&apos;": "'",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
};
const XML_ENTITY_PATTERN = /&(?:amp|apos|gt|lt|quot);/gu;

const decodeOnce = (value: string): string =>
  value.replaceAll(
    XML_ENTITY_PATTERN,
    (entity) => XML_ENTITIES[entity] ?? entity
  );

// Many map samples were pasted already escaped (USBSTOR\Disk&amp;amp;Ven_...), so decode twice.
const decodeXml = (value: string): string =>
  decodeOnce(decodeOnce(value)).trim();

function readSampleFields(sampleXml: string): [string, string][] {
  const named = [...sampleXml.matchAll(NAMED_DATA_PATTERN)].map(
    (match): [string, string] => [
      match.groups?.name ?? "",
      decodeXml(match.groups?.value ?? ""),
    ]
  );
  if (named.length > 0) {
    return named;
  }
  const userData = sampleXml.match(USER_DATA_PATTERN)?.groups?.body ?? "";
  return [...userData.matchAll(LEAF_ELEMENT_PATTERN)].map((match) => [
    match.groups?.name ?? "",
    decodeXml(match.groups?.value ?? ""),
  ]);
}

function readMapFieldNames(map: EventLogMap): string[] {
  return map.fields.flatMap((field) =>
    field.values.flatMap((value) => {
      const name =
        value.xpath.match(XPATH_NAME_PATTERN)?.groups?.name ??
        value.xpath.match(XPATH_USER_DATA_PATTERN)?.groups?.name;
      return name ? [name] : [];
    })
  );
}

// Words of the insight in reading order: "What to check" first, it names the fields that matter most.
function readInsightWords(
  insight: EventLogInsight | undefined
): Map<string, number> {
  const ranks = new Map<string, number>();
  if (!insight) {
    return ranks;
  }
  const text = [
    ...insight.check,
    insight.answer,
    insight.attackerUse ?? "",
  ].join(" ");
  for (const word of text.match(WORD_PATTERN) ?? []) {
    if (!ranks.has(word)) {
      ranks.set(word, ranks.size);
    }
  }
  return ranks;
}

export function getEventFields(
  event: EventLogEvent,
  insight?: EventLogInsight
): EventField[] {
  const mapNames = new Set(event.maps.flatMap(readMapFieldNames));
  const insightWords = readInsightWords(insight);
  const fields = new Map<string, EventField>();

  const add = (name: string, sample: string) => {
    if (!name || fields.has(name)) {
      return;
    }
    fields.set(name, {
      insightRank: insightWords.get(name) ?? Number.POSITIVE_INFINITY,
      isKey: mapNames.has(name) || insightWords.has(name),
      name,
      sample,
    });
  };

  for (const map of event.maps) {
    if (mismatchedSampleId(event, map) !== undefined) {
      continue;
    }
    for (const [name, sample] of readSampleFields(map.sampleXml)) {
      add(name, sample);
    }
  }
  // Maps without a usable sample still name the fields they read.
  for (const name of mapNames) {
    add(name, "");
  }
  return [...fields.values()];
}

/** Key fields, the ones the insight names first, then the others in XML order. */
export function getKeyFields(fields: EventField[]): EventField[] {
  return fields
    .filter((field) => field.isKey)
    .toSorted((left, right) => left.insightRank - right.insightRank);
}
