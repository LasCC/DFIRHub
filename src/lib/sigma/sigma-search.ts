import MiniSearch from "minisearch";

import { SIGMA_RULES_DATA_PATH, SIGMA_RULES_INDEX_PATH } from "./paths";
import type { SigmaRuleEntry } from "./types";

export const RESULT_LIMIT = 50;

export interface SigmaFilters {
  level: string;
  product: string;
}

export interface SigmaIndex {
  levels: string[];
  products: string[];
  search: (
    query: string,
    filters: SigmaFilters
  ) => {
    results: SigmaRuleEntry[];
    total: number;
  };
}

const TECHNIQUE = /^(?:attack\.)?(?<id>t\d{4}(?:\.\d{0,3})?)$/iu;
const RULE_ID = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/iu;
const LEVELS = ["critical", "high", "medium", "low", "informational"];

export function buildSigmaIndex(entries: SigmaRuleEntry[]): SigmaIndex {
  const newest = entries
    .filter((entry) => entry.status !== "deprecated")
    .toSorted(
      (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
    );
  const search = new MiniSearch({
    fields: ["title", "description", "tagsJoined", "logsourceJoined"],
    searchOptions: {
      boost: { title: 3, tagsJoined: 2, description: 1, logsourceJoined: 1 },
      prefix: true,
      fuzzy: 0.2,
    },
  });
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const entry of entries) {
    const { category, product, service } = entry.logsource;
    search.add({
      id: entry.id,
      title: entry.title,
      description: entry.description,
      tagsJoined: entry.tags.join(" "),
      logsourceJoined: [category, product, service].filter(Boolean).join(" "),
    });
  }

  function rankedRules(query: string) {
    if (!query) {
      return newest;
    }
    const normalized = query.toLowerCase();
    const exact = byId.get(normalized);
    if (exact || RULE_ID.test(normalized)) {
      return exact ? [exact] : [];
    }
    // MiniSearch tokenizes a dotted ID and fuzzy-matches each part. A complete
    // sub-technique must match one tag, while a parent includes its children.
    const technique = TECHNIQUE.exec(normalized)?.groups?.id;
    if (technique) {
      const prefix = `attack.${technique}`;
      return newest.filter((entry) =>
        entry.tags.some((tag) => tag.toLowerCase().startsWith(prefix))
      );
    }
    return search.search(query).flatMap(({ id }) => byId.get(id) ?? []);
  }

  return {
    products: [
      ...new Set(entries.map((entry) => entry.logsource.product ?? "")),
    ]
      .filter(Boolean)
      .toSorted(),
    levels: LEVELS.filter((level) =>
      entries.some((entry) => entry.level === level)
    ),
    search(query, { level, product }) {
      // Filter the full ranked set. A rare platform may first appear after the first page.
      const matches = rankedRules(query).filter(
        (entry) =>
          (!level || entry.level === level) &&
          (!product || entry.logsource.product === product)
      );
      return { results: matches.slice(0, RESULT_LIMIT), total: matches.length };
    },
  };
}

async function fetchData<T>(path: string, name: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load sigma ${name}: ${response.status}`);
  }
  return response.json();
}

let indexPromise: Promise<SigmaIndex> | null = null;
let rulesPromise: Promise<Record<string, string>> | null = null;

export function loadSigmaIndex() {
  indexPromise ??= fetchData<SigmaRuleEntry[]>(SIGMA_RULES_INDEX_PATH, "index")
    .then(buildSigmaIndex)
    .catch((error: unknown) => {
      indexPromise = null;
      throw error;
    });
  return indexPromise;
}

export async function loadSigmaRule(id: string): Promise<string | null> {
  rulesPromise ??= fetchData<Record<string, string>>(
    SIGMA_RULES_DATA_PATH,
    "rules"
  ).catch((error: unknown) => {
    rulesPromise = null;
    throw error;
  });
  const source = rulesPromise;
  const rules = await source;
  const rule = rules[id];
  if (!rule && source === rulesPromise) {
    rulesPromise = null;
  }
  return rule ?? null;
}
