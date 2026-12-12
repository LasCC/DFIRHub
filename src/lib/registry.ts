import fs from "node:fs";
import path from "node:path";

import * as yaml from "js-yaml";

import { parseReferenceLine, uniqueReferences } from "./referenceLinks";
import type { SourceReference } from "./referenceLinks";
import { normalizeHive } from "./registryHives";
import { getRegistryInsight } from "./registryInsights";
import { createSlug } from "./slug";

export const REGISTRY_BATCH_FILE = "DFIRBatch.reb";
export const RECMD_REPO = path.join(process.cwd(), "src/content/recmd");
export const BATCH_PATH = `BatchExamples/${REGISTRY_BATCH_FILE}`;
export const REGISTRY_SOURCE_URL = `https://github.com/EricZimmerman/RECmd/blob/master/${BATCH_PATH}`;
export const REGISTRY_LICENSE_URL =
  "https://github.com/EricZimmerman/RECmd/blob/master/LICENSE";
export const REGISTRY_CREDITS_URL =
  "https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.md";

export interface RegistryEntry {
  hive: string;
  keyPath: string;
  valueName?: string;
  recursive: boolean;
  comment: string;
}

export interface RegistryArtifact {
  name: string;
  slug: string;
  category: string;
  entries: RegistryEntry[];
  hives: string[];
  references: SourceReference[];
  summary: string;
}

interface RegistryBatchInfo {
  author: string;
  version: string;
}

interface RawBatchEntry {
  Description?: string;
  HiveType?: string;
  Category?: string;
  KeyPath?: string;
  ValueName?: string;
  Recursive?: boolean;
  Comment?: string;
}

type BatchToken =
  | { type: "entry"; entry: RawBatchEntry }
  | { type: "reference"; reference: SourceReference }
  | { type: "header"; reference: SourceReference };

const COMMENT_LINE_PATTERN = /^\s*#/u;
const SECTION_HEADER_PATTERN = /^#\s*[^#>]+->\s*(?<title>.+)$/u;
const COMMENT_PREFIX_PATTERN = /^\s*#\s*/u;
const BATCH_AUTHOR_PATTERN = /^Author:\s*(?<value>.+)$/mu;
const BATCH_VERSION_PATTERN = /^Version:\s*(?<value>.+)$/mu;
const WHITESPACE_PATTERN = /\s+/gu;

let artifactCache: RegistryArtifact[] | undefined;
let bySlug: Map<string, RegistryArtifact> | undefined;
let batchSource: string | undefined;

function readBatchFile(): string {
  batchSource ??= fs.readFileSync(path.join(RECMD_REPO, BATCH_PATH), "utf-8");
  return batchSource;
}

function normalizeCategory(category: string): string {
  return category
    .replaceAll("-", " ")
    .replaceAll(WHITESPACE_PATTERN, " ")
    .trim();
}

function dedent(lines: string[]): string {
  const indents = lines
    .filter((line) => line.trim().length > 0)
    .map((line) => line.length - line.trimStart().length);
  const minIndent = Math.min(...indents);
  return lines.map((line) => line.slice(minIndent)).join("\n");
}

function parseEntryChunk(lines: string[]): RawBatchEntry[] {
  if (lines.every((line) => line.trim().length === 0)) {
    return [];
  }
  const parsed = yaml.load(dedent(lines));
  return Array.isArray(parsed) ? (parsed as RawBatchEntry[]) : [];
}

function isCompleteEntry(entry: RawBatchEntry): boolean {
  return Boolean(entry?.Description && entry.KeyPath && entry.HiveType);
}

function tokenizeBatchFile(source: string): BatchToken[] {
  const tokens: BatchToken[] = [];
  let chunk: string[] = [];

  const flushChunk = () => {
    for (const entry of parseEntryChunk(chunk)) {
      tokens.push({ entry, type: "entry" });
    }
    chunk = [];
  };

  for (const line of source.split("\n")) {
    if (!COMMENT_LINE_PATTERN.test(line)) {
      chunk.push(line);
      continue;
    }

    flushChunk();

    const header = line.match(SECTION_HEADER_PATTERN)?.groups?.title;
    if (header) {
      const [reference] = parseReferenceLine(header);
      if (reference) {
        tokens.push({
          reference: {
            ...reference,
            label: `${reference.label ?? ""} website`,
          },
          type: "header",
        });
      }
    } else {
      for (const reference of parseReferenceLine(
        line.replace(COMMENT_PREFIX_PATTERN, "")
      )) {
        tokens.push({ reference, type: "reference" });
      }
    }
  }
  flushChunk();

  return tokens.filter(
    (token) => token.type !== "entry" || isCompleteEntry(token.entry)
  );
}

function addEntry(artifact: RegistryArtifact, raw: RawBatchEntry) {
  const entry: RegistryEntry = {
    comment: raw.Comment?.trim() ?? "",
    hive: normalizeHive(String(raw.HiveType)),
    keyPath: String(raw.KeyPath),
    recursive: raw.Recursive === true,
    valueName: raw.ValueName ? String(raw.ValueName) : undefined,
  };
  const isDuplicate = artifact.entries.some(
    (known) =>
      known.hive === entry.hive &&
      known.keyPath === entry.keyPath &&
      known.valueName === entry.valueName
  );
  if (!isDuplicate) {
    artifact.entries.push(entry);
  }
  if (!artifact.hives.includes(entry.hive)) {
    artifact.hives.push(entry.hive);
  }
}

function assignUniqueRegistrySlugs(artifacts: RegistryArtifact[]) {
  const used = new Set<string>();
  for (const artifact of artifacts) {
    const base = createSlug(artifact.name) || "registry-artifact";
    let slug = base;
    let suffix = 2;
    while (used.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    artifact.slug = slug;
    used.add(slug);
  }
}

function parseRegistryBatch(source: string): RegistryArtifact[] {
  const artifactsByName = new Map<string, RegistryArtifact>();
  let runArtifacts: RegistryArtifact[] = [];
  let runIsClosed = true;
  let pendingHeaderReferences: SourceReference[] = [];

  for (const token of tokenizeBatchFile(source)) {
    if (token.type === "header") {
      pendingHeaderReferences.push(token.reference);
      runIsClosed = true;
      continue;
    }

    if (token.type === "reference") {
      for (const artifact of runArtifacts) {
        artifact.references.push(token.reference);
      }
      runIsClosed = true;
      continue;
    }

    if (runIsClosed) {
      runArtifacts = [];
      runIsClosed = false;
    }

    const name = String(token.entry.Description).trim();
    const key = name.toLowerCase();
    let artifact = artifactsByName.get(key);
    if (!artifact) {
      artifact = {
        category: normalizeCategory(String(token.entry.Category ?? "Other")),
        entries: [],
        hives: [],
        name,
        references: [],
        slug: "",
        summary: "",
      };
      artifactsByName.set(key, artifact);
    }

    addEntry(artifact, token.entry);
    if (!runArtifacts.includes(artifact)) {
      runArtifacts.push(artifact);
    }
    artifact.references.push(...pendingHeaderReferences);
    pendingHeaderReferences = [];
  }

  const artifacts = [...artifactsByName.values()];
  assignUniqueRegistrySlugs(artifacts);
  for (const artifact of artifacts) {
    artifact.references = uniqueReferences(artifact.references);
    artifact.summary =
      artifact.entries.find((entry) => entry.comment)?.comment ?? "";
  }
  return artifacts;
}

export function loadRegistryArtifacts(): RegistryArtifact[] {
  artifactCache ??= parseRegistryBatch(readBatchFile());
  return artifactCache;
}

export function getRegistryBatchInfo(): RegistryBatchInfo {
  const source = readBatchFile();
  return {
    author: source.match(BATCH_AUTHOR_PATTERN)?.groups?.value.trim() ?? "",
    version: source.match(BATCH_VERSION_PATTERN)?.groups?.value.trim() ?? "",
  };
}

export function getRegistryArtifactsByCategory(): Map<
  string,
  RegistryArtifact[]
> {
  return Map.groupBy(loadRegistryArtifacts(), (artifact) => artifact.category);
}

export function getRegistryArtifactBySlug(
  slug: string
): RegistryArtifact | undefined {
  bySlug ??= new Map(
    loadRegistryArtifacts().map((artifact) => [artifact.slug, artifact])
  );
  return bySlug.get(slug);
}

export function isThinRegistryArtifact(artifact: RegistryArtifact): boolean {
  if (getRegistryInsight(artifact.slug)) {
    return false;
  }
  return artifact.entries.length <= 1 && artifact.references.length === 0;
}
