import * as yaml from "js-yaml";

import { backends } from "./backends";
import type { BackendConfig, CorrelationType } from "./types";

export interface CorrelationSummary {
  types: string[];
  // Rule names or ids that a correlation lists but the input does not hold.
  missingRules: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function toList(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

/** Reads the correlation documents of a rule collection, or null if it has none. */
export function readCorrelations(input: string): CorrelationSummary | null {
  let documents: unknown[];
  try {
    documents = yaml.loadAll(input);
  } catch {
    return null;
  }

  const known = new Set<string>();
  const types = new Set<string>();
  const references: string[] = [];
  for (const doc of documents) {
    if (!isRecord(doc)) {
      continue;
    }
    for (const key of ["name", "id"] as const) {
      if (typeof doc[key] === "string") {
        known.add(doc[key]);
      }
    }
    if (isRecord(doc.correlation)) {
      if (typeof doc.correlation.type === "string") {
        types.add(doc.correlation.type);
      }
      references.push(...toList(doc.correlation.rules));
    }
  }

  if (types.size === 0) {
    return null;
  }
  return {
    missingRules: [...new Set(references)].filter((ref) => !known.has(ref)),
    types: [...types],
  };
}

export function supportsCorrelations(
  backend: BackendConfig,
  types: string[]
): boolean {
  return types.every((type) =>
    backend.correlationTypes?.includes(type as CorrelationType)
  );
}

/** One sentence on why a backend cannot convert these correlation types. */
export function describeCorrelationLimit(
  backend: BackendConfig,
  types: string[]
): string {
  return backend.correlationTypes?.length
    ? `${backend.name} cannot convert ${types.join(" and ")} correlations.`
    : `${backend.name} cannot convert correlation rules.`;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) {
    return names.join("");
  }
  return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

/**
 * Says why a backend cannot convert the correlations in the input, before
 * pySigma fails with an error that names neither the cause nor a way out.
 */
export function findCorrelationProblem(
  input: string,
  backend: BackendConfig
): string | null {
  const summary = readCorrelations(input);
  if (!summary) {
    return null;
  }

  const [firstMissing] = summary.missingRules;
  if (firstMissing) {
    const rules = summary.missingRules.map((rule) => `"${rule}"`).join(", ");
    return `This correlation rule lists ${rules}, which ${summary.missingRules.length === 1 ? "is" : "are"} not in the editor. A correlation rule converts only together with the rules it lists. Paste each of those rules in the editor, separated by a line with ---, and give each one "name: ${firstMissing}" (or the matching id).`;
  }

  if (supportsCorrelations(backend, summary.types)) {
    return null;
  }
  const alternatives = backends
    .filter((b) => supportsCorrelations(b, summary.types))
    .map((b) => b.name);
  const useInstead =
    alternatives.length > 0
      ? ` Choose ${joinNames(alternatives)} instead.`
      : " No target here can convert it.";
  const reason = describeCorrelationLimit(backend, summary.types);
  const unordered =
    summary.types.includes("temporal_ordered") &&
    backend.correlationTypes?.includes("temporal")
      ? ` Or change the type to temporal: ${backend.name} can convert it, but the query then ignores the order of the events.`
      : "";
  return `${reason}${useInstead}${unordered}`;
}
