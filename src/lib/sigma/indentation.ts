import * as yaml from "js-yaml";

/**
 * Finds and repairs Sigma rules that lost their indentation on the way
 * into the editor, for example when copied from a web page that renders
 * YAML without leading spaces. Such a rule still parses, but "logsource"
 * and "detection" are empty and their children become top-level keys, so
 * pySigma fails with "'NoneType' object is not subscriptable".
 */

const INDENT = "  ";
const TOP_LEVEL_KEYS = new Set([
  "author",
  "correlation",
  "date",
  "description",
  "detection",
  "falsepositives",
  "fields",
  "filter",
  "id",
  "level",
  "license",
  "logsource",
  "modified",
  "name",
  "references",
  "related",
  "scope",
  "status",
  "tags",
  "taxonomy",
  "title",
]);
const LOGSOURCE_KEYS = new Set([
  "category",
  "definition",
  "product",
  "service",
]);
const DETECTION_KEYS = new Set(["condition", "timeframe"]);
const CORRELATION_KEYS = new Set([
  "aliases",
  "condition",
  "generate",
  "group-by",
  "rules",
  "timespan",
  "type",
]);
const CONDITION_KEYS = new Set(["eq", "field", "gt", "gte", "lt", "lte"]);
const CONDITION_WORDS = new Set(["all", "and", "not", "of", "or", "them"]);

const KEY_LINE = /^(?<key>[\w.|*@-]+):(?<rest>\s.*)?$/u;
const LIST_ITEM = /^-(?:\s|$)/u;
const LIST_ITEM_WITH_KEY = /^-\s+[\w.|*@-]+:(?:\s|$)/u;
const BLOCK_SCALAR = /[|>][+-]?$/u;
const CONDITION_LINE = /^\s*condition:(?<expression>.*)$/gmu;
const CONDITION_TOKEN = /[\w*]+/gu;
const DIGITS = /^\d+$/u;
const LEADING_TABS = /^\t+/gmu;
const HAS_LEADING_TAB = /^\t/mu;
const DOCUMENT_SEPARATOR = /^---[ \t]*$/mu;

type RuleDocument = Record<string, unknown>;

function isMapping(value: unknown): value is RuleDocument {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function loadDocuments(input: string): unknown[] | null {
  try {
    return yaml.loadAll(input);
  } catch {
    return null;
  }
}

function lostIndentation(doc: RuleDocument): boolean {
  const emptySection = ["logsource", "detection", "correlation"].some(
    (key) => key in doc && !isMapping(doc[key])
  );
  const strayKey = ["condition", "category", "product", "service"].some(
    (key) => key in doc
  );
  return emptySection || strayKey;
}

/** True when the input is a Sigma rule whose nesting was lost. */
export function hasLostIndentation(input: string): boolean {
  if (HAS_LEADING_TAB.test(input)) {
    return loadDocuments(input) === null;
  }
  const documents = loadDocuments(input);
  return (
    documents?.some((doc) => isMapping(doc) && lostIndentation(doc)) ?? false
  );
}

// Matches "sel_*" against "sel_parent" without building a regex from user
// text. Literal parts between the stars must appear in order; the first part
// anchors at the start and the last at the end. Linear in the key length.
export function matchesGlob(pattern: string, key: string): boolean {
  const parts = pattern.split("*");
  if (parts.length === 1) {
    return pattern === key;
  }
  const first = parts[0] ?? "";
  const last = parts.at(-1) ?? "";
  if (
    first.length + last.length > key.length ||
    !key.startsWith(first) ||
    !key.endsWith(last)
  ) {
    return false;
  }
  let position = first.length;
  const end = key.length - last.length;
  for (const part of parts.slice(1, -1)) {
    const found = key.indexOf(part, position);
    if (found === -1 || found + part.length > end) {
      return false;
    }
    position = found + part.length;
  }
  return true;
}

// Search identifiers named in the condition, such as "sel_*". Keys that
// match one sit directly under "detection".
function conditionIdentifiers(text: string): string[] {
  const identifiers: string[] = [];
  for (const match of text.matchAll(CONDITION_LINE)) {
    const expression = match.groups?.expression ?? "";
    for (const [token] of expression.matchAll(CONDITION_TOKEN)) {
      if (CONDITION_WORDS.has(token.toLowerCase()) || DIGITS.test(token)) {
        continue;
      }
      identifiers.push(token);
    }
  }
  return identifiers;
}

interface LineState {
  section: string;
  keyIndent: number;
  listIndent: number | null;
  listHasMapping: boolean;
  blockIndent: number | null;
}

function sectionKeyIndent(
  section: string,
  key: string,
  hasValue: boolean,
  identifiers: string[],
  previousWasSearchId: boolean
): number | null {
  if (section === "logsource" && LOGSOURCE_KEYS.has(key)) {
    return 1;
  }
  if (section === "correlation") {
    if (CORRELATION_KEYS.has(key)) {
      return 1;
    }
    return CONDITION_KEYS.has(key) ? 2 : null;
  }
  if (section !== "detection") {
    return null;
  }
  if (DETECTION_KEYS.has(key)) {
    return 1;
  }
  const isSearchId =
    identifiers.length > 0
      ? identifiers.some((pattern) => matchesGlob(pattern, key))
      : !(hasValue || key.includes("|") || previousWasSearchId);
  return isSearchId ? 1 : 2;
}

function repairDocument(text: string): string {
  const identifiers = conditionIdentifiers(text);
  const state: LineState = {
    blockIndent: null,
    keyIndent: 0,
    listHasMapping: false,
    listIndent: null,
    section: "",
  };
  let previousWasSearchId = false;
  const out: string[] = [];

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const keyMatch = KEY_LINE.exec(line);
    const key = keyMatch?.groups?.key ?? "";
    const rest = keyMatch?.groups?.rest?.trim() ?? "";

    // Lines of a "description: |" block stay text until the next top-level key.
    if (state.blockIndent !== null && !TOP_LEVEL_KEYS.has(key)) {
      out.push(line ? INDENT.repeat(state.blockIndent) + line : "");
      continue;
    }
    state.blockIndent = null;

    if (!line) {
      out.push("");
      continue;
    }
    if (line.startsWith("#")) {
      out.push(INDENT.repeat(state.keyIndent) + line);
      continue;
    }
    if (LIST_ITEM.test(line)) {
      state.listIndent = state.keyIndent + 1;
      state.listHasMapping = LIST_ITEM_WITH_KEY.test(line);
      out.push(INDENT.repeat(state.listIndent) + line);
      // "- CommandLine|contains:" opens a nested list under the item's key.
      if (state.listHasMapping && line.endsWith(":")) {
        state.keyIndent = state.listIndent + 1;
      }
      previousWasSearchId = false;
      continue;
    }
    if (!keyMatch) {
      // A wrapped plain value continues past its key or list dash.
      const parent = state.listIndent ?? state.keyIndent;
      out.push(INDENT.repeat(parent + 1) + line);
      continue;
    }

    let level: number;
    if (TOP_LEVEL_KEYS.has(key)) {
      state.section = key;
      level = 0;
    } else {
      const sectionLevel = sectionKeyIndent(
        state.section,
        key,
        rest !== "",
        identifiers,
        previousWasSearchId
      );
      // "- Image: a" then "CommandLine: b": both keys belong to one item.
      const listItemLevel =
        state.listHasMapping && sectionLevel !== 1 ? state.listIndent : null;
      level =
        listItemLevel === null
          ? (sectionLevel ?? state.keyIndent + 1)
          : listItemLevel + 1;
    }

    if (level <= (state.listIndent ?? -1)) {
      state.listIndent = null;
      state.listHasMapping = false;
    }
    previousWasSearchId = state.section === "detection" && level === 1 && !rest;
    out.push(INDENT.repeat(level) + line);
    if (rest === "" || BLOCK_SCALAR.test(rest)) {
      state.keyIndent = level;
    }
    if (BLOCK_SCALAR.test(rest)) {
      state.blockIndent = level + 1;
    }
  }
  return out.join("\n");
}

function isUsableRule(input: string): boolean {
  const documents = loadDocuments(input);
  return (
    documents !== null &&
    documents.some(
      (doc) =>
        isMapping(doc) &&
        !lostIndentation(doc) &&
        (isMapping(doc.detection) || isMapping(doc.correlation))
    )
  );
}

/**
 * Rebuilds the nesting of a Sigma rule from its known keys. Returns null
 * when the result is still not a usable rule, so the editor never swaps
 * in a guess that is worse than the input.
 */
export function repairIndentation(input: string): string | null {
  const untabbed = input.replaceAll(LEADING_TABS, (tabs) =>
    INDENT.repeat(tabs.length)
  );
  if (untabbed !== input && isUsableRule(untabbed)) {
    return untabbed;
  }
  const repaired = untabbed
    .split(DOCUMENT_SEPARATOR)
    .map((doc) => repairDocument(doc))
    .join("---");
  return isUsableRule(repaired) ? repaired : null;
}
