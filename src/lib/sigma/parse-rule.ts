import { loadAll, YAMLException } from "js-yaml";

export type RuleDocument = Record<string, unknown>;

export interface ParsedRule {
  text: string;
  documents: unknown[] | null;
  document: RuleDocument | null;
  error?: { line: number; reason: string };
}

export function isMapping(value: unknown): value is RuleDocument {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseRule(text: string | ParsedRule): ParsedRule {
  if (typeof text !== "string") {
    return text;
  }
  try {
    const documents = loadAll(text);
    const single = documents.length === 1 ? documents[0] : null;
    return { text, documents, document: isMapping(single) ? single : null };
  } catch (error) {
    const issue =
      error instanceof YAMLException
        ? {
            line: (error.mark?.line ?? 0) + 1,
            reason: error.reason || error.message,
          }
        : {
            line: 1,
            reason: error instanceof Error ? error.message : String(error),
          };
    return { text, documents: null, document: null, error: issue };
  }
}
