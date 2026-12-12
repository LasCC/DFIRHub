import MiniSearch from "minisearch";

import { SIGMA_RULES_DATA_PATH, SIGMA_RULES_INDEX_PATH } from "./paths";
import type { SigmaRuleEntry } from "./types";

const NEWEST_RULE_COUNT = 8;
export const RESULT_LIMIT = 50;

export interface SigmaIndex {
  ruleCount: number;
  newestRules: SigmaRuleEntry[];
  search: (query: string) => SigmaRuleEntry[];
}

/** Most recently created rules in the bundled SigmaHQ release, newest first. */
function newestRules(entries: SigmaRuleEntry[]) {
  return entries
    .filter((entry) => entry.status !== "deprecated")
    .toSorted(
      (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)
    )
    .slice(0, NEWEST_RULE_COUNT);
}

function buildIndex(entries: SigmaRuleEntry[]): SigmaIndex {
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

  return {
    newestRules: newestRules(entries),
    ruleCount: entries.length,
    search(query) {
      return search
        .search(query)
        .slice(0, RESULT_LIMIT)
        .flatMap(({ id }) => byId.get(id) ?? []);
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
    .then(buildIndex)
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
