// Treat an event label as a field selector. Keep the channel and any other
// clues (e.g. "Sysmon event ID 1") so shared IDs still resolve by source.
const EVENT_LABEL =
  /(?:^|\s)(?:event(?:[\s_-]*log)?(?:[\s_-]*(?:id|code|number))?|eid)\s*[:=#-]?\s*(?<id>\d+)(?=\s|$)/u;
const WHITESPACE = /\s+/u;
const PATH_START = /^(?:[a-z]:|%[^%]+%|~|\.{1,2})?[/\\]/u;
const FILLER = new Set([
  "a",
  "an",
  "are",
  "can",
  "did",
  "do",
  "does",
  "find",
  "for",
  "how",
  "i",
  "in",
  "into",
  "is",
  "located",
  "me",
  "mean",
  "my",
  "of",
  "on",
  "see",
  "show",
  "tell",
  "the",
  "to",
  "via",
  "what",
  "where",
  "which",
  "who",
  "why",
]);

export function referenceQuery(input: string) {
  const raw = input.trim().toLowerCase();
  // Preserve embedded spaces and wildcards in pasted filesystem paths.
  if (PATH_START.test(raw)) {
    return { needle: raw, terms: [raw], eventId: undefined };
  }
  const phrase = raw.replace(/\?$/u, "");
  const eventId = EVENT_LABEL.exec(phrase)?.groups?.id;
  const words = phrase.replace(EVENT_LABEL, " $<id>").trim().split(WHITESPACE);
  // Only omit whole words. Keep filenames, paths, flags and field names intact.
  const terms = words.filter(
    (word) =>
      !FILLER.has(word) && !(eventId && (word === "windows" || word === "used"))
  );
  if (!terms.length) {
    return { needle: raw, terms: [raw], eventId };
  }
  const normalized = terms.map((word) => {
    if (terms.length > 1 && (word === "logs" || word === "logins")) {
      return word.slice(0, -1);
    }
    return word;
  });
  return { needle: normalized.join(" "), terms: normalized, eventId };
}
