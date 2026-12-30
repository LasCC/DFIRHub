import fs from "node:fs";
import path from "node:path";

import * as yaml from "js-yaml";

import { AI_TOOLS, aiTools } from "./aiTools";
import type { KapeTargetEntry } from "./kapeEntries";
import {
  collectLeafTargets,
  collectUniqueEntries,
  joinPathAndMask,
} from "./kapeEntries";
import {
  KAPEFILES_DIRECTORY,
  KAPE_DISABLED_FOLDER,
  readKapeYaml,
  warnUnparsableKapeFile,
} from "./kapeSource";
import { platformTools } from "./platformTools";

export const TARGETS_FOLDER = "Targets";
export const LOCAL_TARGETS = "public/targets";
const VERSION_LINE_PATTERN =
  /^Version:[ \t]*["']?(?<value>[^"'\r\n]+?)["']?[ \t]*$/mu;
const DEFAULT_TARGET_VERSION = "1.0";
const TARGET_FILE_EXTENSION = ".tkape";
const TARGET_FILE_EXTENSION_PATTERN = /\.tkape$/u;
const COMPOUND_PREFIX_PATTERN = /^!/u;
const DOCUMENTATION_MARKER = "# Documentation";
const EMPTY_DOCUMENTATION_LINE = "N/A";

export interface KapeTarget {
  name: string;
  kapeName: string;
  description: string;
  author: string;
  version: string;
  category: string;
  slug: string;
  sourceFile: string;
  sourceFolder?: string;
  keywords?: string;
  isCompound: boolean;
  entries: KapeTargetEntry[];
  referencedTargets: string[];
  documentation: string[];
}

// Prefer a current Windows path over the XP-era profile folder.
const LEGACY_PROFILE_PATTERN = /documents and settings/iu;
export const isLegacyProfile = (entry: KapeTargetEntry) =>
  LEGACY_PROFILE_PATTERN.test(entry.path);

// Ship extra paths as one string. A line break cannot occur in a Windows
// filename, whereas spaces and pipes can occur in collection patterns.
export function targetLocations(target: KapeTarget) {
  const [location = "", ...rest] = target.entries
    .toSorted((a, b) => Number(isLegacyProfile(a)) - Number(isLegacyProfile(b)))
    .map((entry) => joinPathAndMask(entry.path, entry.fileMask));
  return { location, otherPaths: rest.length ? rest.join("\n") : undefined };
}

interface RawKapeTarget {
  Description?: string;
  Author?: string;
  Targets?: RawKapeTargetEntry[];
}

interface RawKapeTargetEntry {
  Name?: string;
  Category?: string;
  Path?: string;
  FileMask?: string;
  Recursive?: boolean;
  Comment?: string;
}

interface TargetIndexes {
  bySlug: Map<string, KapeTarget>;
  byReferenceName: Map<string, KapeTarget[]>;
}

let targetCache: KapeTarget[] | null = null;
let targetIndexesCache: TargetIndexes | null = null;
let collectionLookupCache: Map<string, KapeTarget[]> | null = null;

function isTargetReference(entryPath: string): boolean {
  return entryPath.endsWith(TARGET_FILE_EXTENSION);
}

export function referenceName(reference: string): string {
  return path
    .basename(reference.replaceAll("\\", "/"))
    .replace(TARGET_FILE_EXTENSION_PATTERN, "")
    .replace(COMPOUND_PREFIX_PATTERN, "");
}

function createSlug(fileName: string): string {
  return referenceName(fileName)
    .replaceAll(/[^a-zA-Z0-9_-]+/gu, "-")
    .replaceAll(/^-|-$/gu, "")
    .toLowerCase();
}

export function targetSourcePath(target: KapeTarget): string {
  const folder = target.sourceFolder ?? `${TARGETS_FOLDER}/${target.category}`;
  return `${folder}/${target.sourceFile}`;
}

function canonicalOrderKey(target: KapeTarget): string {
  return `${target.category}/${target.sourceFile}`.toLowerCase();
}

function byCanonicalOrder(left: KapeTarget, right: KapeTarget): number {
  return canonicalOrderKey(left).localeCompare(canonicalOrderKey(right));
}

function stableHash(input: string): string {
  let hash = 0;
  for (let index = 0; index < input.length; index++) {
    hash = (hash * 31 + (input.codePointAt(index) ?? 0)) % 4_294_967_296;
  }
  return hash.toString(36).slice(0, 6);
}

function assignUniqueSlugs(targets: KapeTarget[]): void {
  const groupedBySlug = Map.groupBy(targets, (target) => target.slug);
  const usedSlugs = new Set(groupedBySlug.keys());

  for (const [slug, grouped] of groupedBySlug) {
    const [, ...duplicates] = grouped.toSorted(byCanonicalOrder);

    for (const duplicate of duplicates) {
      const categorySuffix = createSlug(duplicate.category) || "category";
      const sourceSuffix =
        createSlug(
          duplicate.sourceFile.replace(TARGET_FILE_EXTENSION_PATTERN, "")
        ) || "target";
      const discriminator = stableHash(canonicalOrderKey(duplicate));
      const candidates = [
        `${slug}-${categorySuffix}`,
        `${slug}-${sourceSuffix}`,
        `${slug}-${categorySuffix}-${discriminator}`,
      ];
      const uniqueSlug =
        candidates.find((candidate) => !usedSlugs.has(candidate)) ??
        `${slug}-${categorySuffix}-${sourceSuffix}-${discriminator}`;
      if (usedSlugs.has(uniqueSlug)) {
        throw new Error(`Duplicate artifact slug detected: ${uniqueSlug}`);
      }
      duplicate.slug = uniqueSlug;
      usedSlugs.add(uniqueSlug);
    }
  }
}

function readDocumentation(content: string): string[] {
  const documentation: string[] = [];
  let inDocSection = false;
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith(DOCUMENTATION_MARKER)) {
      inDocSection = true;
      continue;
    }
    if (inDocSection && trimmed.startsWith("#")) {
      const docLine = trimmed.replace(/^#\s*/u, "").trim();
      if (docLine && docLine !== EMPTY_DOCUMENTATION_LINE) {
        documentation.push(docLine);
      }
    }
  }
  return documentation;
}

function toEntry(raw: RawKapeTargetEntry): KapeTargetEntry {
  return {
    name: raw.Name || "",
    category: raw.Category || "",
    path: raw.Path || "",
    fileMask: raw.FileMask,
    recursive: raw.Recursive,
    comment: raw.Comment,
  };
}

function parseKapeFile(
  categoryDir: string,
  sourceFile: string,
  category: string
): KapeTarget | null {
  const filePath = path.join(categoryDir, sourceFile);
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const fileName = path.basename(filePath);
    const yamlContent = readKapeYaml(content);
    const raw = yaml.load(yamlContent) as RawKapeTarget;

    if (!raw?.Targets) {
      return null;
    }

    const allEntries = raw.Targets.map(toEntry);
    const referencedTargets = allEntries
      .map((entry) => entry.path)
      .filter(isTargetReference);

    return {
      name: referenceName(fileName),
      kapeName: fileName.replace(TARGET_FILE_EXTENSION_PATTERN, ""),
      description: raw.Description || "",
      author: raw.Author || "Unknown",
      version:
        yamlContent.match(VERSION_LINE_PATTERN)?.groups?.value ??
        DEFAULT_TARGET_VERSION,
      category,
      slug: createSlug(fileName),
      sourceFile: sourceFile.replaceAll(path.sep, "/"),
      isCompound: referencedTargets.length > 0,
      entries: allEntries.filter((entry) => !isTargetReference(entry.path)),
      referencedTargets,
      documentation: readDocumentation(content),
    };
  } catch (error) {
    warnUnparsableKapeFile(filePath, error);
    return null;
  }
}

export function loadAllTargets(): KapeTarget[] {
  if (targetCache) {
    return targetCache;
  }

  const targetsDir = path.join(
    process.cwd(),
    KAPEFILES_DIRECTORY,
    TARGETS_FOLDER
  );
  if (!fs.existsSync(targetsDir)) {
    throw new Error(
      `KapeFiles Targets directory not found: ${targetsDir}. Run git submodule update --init.`
    );
  }

  const categories = fs
    .readdirSync(targetsDir, { withFileTypes: true })
    .filter(
      (dirent) =>
        dirent.isDirectory() &&
        !dirent.name.startsWith(".") &&
        dirent.name !== KAPE_DISABLED_FOLDER
    )
    .map((dirent) => dirent.name)
    .toSorted();

  const targets: KapeTarget[] = [];
  for (const category of categories) {
    const categoryDir = path.join(targetsDir, category);
    const files = fs
      .readdirSync(categoryDir, { recursive: true, encoding: "utf-8" })
      .filter(
        (file) =>
          file.endsWith(TARGET_FILE_EXTENSION) &&
          !file
            .split(path.sep)
            .some(
              (part) => part.startsWith(".") || part === KAPE_DISABLED_FOLDER
            )
      )
      .toSorted();
    for (const file of files) {
      const target = parseKapeFile(categoryDir, file, category);
      if (target) {
        targets.push(target);
      }
    }
  }

  // Resolve upstream names before applying editorial categories. Neither
  // regrouping nor local definitions should change an existing target URL.
  assignUniqueSlugs(targets);
  const files = fs.globSync("*/*.tkape", { cwd: LOCAL_TARGETS });
  for (const file of files.toSorted()) {
    const target = parseKapeFile(LOCAL_TARGETS, file, "Apps");
    if (!target || targets.some(({ slug }) => slug === target.slug)) {
      throw new Error(`Invalid or duplicate DFIRHub target: ${file}`);
    }
    targets.push({ ...target, sourceFolder: LOCAL_TARGETS });
  }
  for (const target of targets) {
    if (aiTools.has(target.slug)) {
      target.sourceFolder ??= `${TARGETS_FOLDER}/${target.category}`;
      target.category = AI_TOOLS;
    }
    const tool = platformTools.get(target.slug);
    if (tool) {
      target.name = tool.name;
      target.keywords = ["Windows", target.kapeName, tool.keywords]
        .filter(Boolean)
        .join(" ");
    }
  }
  targetCache = targets;
  return targets;
}

function getTargetIndexes(): TargetIndexes {
  if (targetIndexesCache) {
    return targetIndexesCache;
  }
  const allTargets = loadAllTargets();
  targetIndexesCache = {
    bySlug: new Map(allTargets.map((target) => [target.slug, target])),
    byReferenceName: Map.groupBy(allTargets, (target) =>
      referenceName(target.sourceFile).toLowerCase()
    ),
  };
  return targetIndexesCache;
}

export function getTargetBySlug(slug: string): KapeTarget | undefined {
  return getTargetIndexes().bySlug.get(slug);
}

export function getTargetsByCategory(category: string): KapeTarget[] {
  return loadAllTargets().filter(
    (target) => target.category.toLowerCase() === category.toLowerCase()
  );
}

export function getCompoundTargets(): KapeTarget[] {
  return loadAllTargets().filter((target) => target.isCompound);
}

export function getIndividualTargets(): KapeTarget[] {
  return loadAllTargets().filter((target) => !target.isCompound);
}

export function findTargetByReference(
  reference: string
): KapeTarget | undefined {
  const { bySlug, byReferenceName } = getTargetIndexes();
  const name = referenceName(reference);
  return (
    byReferenceName.get(name.toLowerCase())?.toSorted(byCanonicalOrder)[0] ??
    bySlug.get(createSlug(name))
  );
}

function getReferencedTargets(target: KapeTarget): KapeTarget[] {
  const found = target.referencedTargets
    .map(findTargetByReference)
    .filter((candidate): candidate is KapeTarget => candidate !== undefined);
  return [...new Set(found)];
}

const collections = new WeakMap<
  KapeTarget,
  {
    members: KapeTarget[];
    references: KapeTarget[];
    entries: KapeTargetEntry[];
  }
>();

function resolveCollection(target: KapeTarget) {
  const cached = collections.get(target);
  if (cached) {
    return cached;
  }
  const members = collectLeafTargets([target], getReferencedTargets);
  // A compound can have paths of its own in addition to its children.
  const references = target.isCompound
    ? members.filter((member) => member !== target)
    : [target];
  const result = {
    members,
    references,
    entries: collectUniqueEntries(members),
  };
  collections.set(target, result);
  return result;
}

export function resolveCompoundReferences(target: KapeTarget): KapeTarget[] {
  return resolveCollection(target).references;
}

export function getCollectionMembers(target: KapeTarget): KapeTarget[] {
  return resolveCollection(target).members;
}

export function getResolvedEntries(target: KapeTarget): KapeTargetEntry[] {
  return resolveCollection(target).entries;
}

export function findCollectionsContaining(targetSlug: string): KapeTarget[] {
  if (!collectionLookupCache) {
    const lookup = new Map<string, KapeTarget[]>();
    for (const compound of getCompoundTargets()) {
      for (const member of resolveCompoundReferences(compound)) {
        const existing = lookup.get(member.slug) ?? [];
        existing.push(compound);
        lookup.set(member.slug, existing);
      }
    }
    collectionLookupCache = lookup;
  }
  return collectionLookupCache.get(targetSlug) ?? [];
}

export function getCategories(): string[] {
  return [
    ...new Set(loadAllTargets().map((target) => target.category)),
  ].toSorted();
}

export function getCategoryCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { category } of loadAllTargets()) {
    counts[category] = (counts[category] ?? 0) + 1;
  }
  return counts;
}
