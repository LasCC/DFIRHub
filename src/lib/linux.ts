import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "astro/zod";
import { load } from "js-yaml";

import { categoryImage } from "./categoryArtwork";

export const LINUX_DIRECTORY = "src/content/linux";

const text = z.string().regex(/\S/u, "Expected non-empty text");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
const artwork = text.refine((value) => categoryImage(value), "Unknown artwork");
const query = z.strictObject({
  label: text,
  command: text,
  note: text,
});

const artifactSchema = z.strictObject({
  name: text,
  slug,
  category: artwork,
  icon: artwork,
  order: z.int().positive().default(Number.MAX_SAFE_INTEGER),
  summary: text,
  format: text,
  paths: z
    .array(z.strictObject({ path: text.regex(/^~?\//u), note: text }))
    .min(1),
  fields: z.array(z.strictObject({ name: text, meaning: text })).min(1),
  limit: text,
  observation: text.optional(),
  offline: query,
  live: query,
  related: z.array(slug).min(1),
  sources: z
    .array(
      z.strictObject({ label: text, url: z.url({ protocol: /^https$/u }) })
    )
    .min(2),
});

export type LinuxArtifact = z.infer<typeof artifactSchema> & {
  sourceFile: string;
};

export function parseLinuxArtifacts(files: Record<string, string>) {
  const records = new Map<string, LinuxArtifact>();
  for (const [filename, source] of Object.entries(files)) {
    const data = load(source, { filename, maxAliases: 0 });
    const parsed = artifactSchema.safeParse(data);
    if (!parsed.success) {
      throw new Error(`${filename}\n${z.prettifyError(parsed.error)}`);
    }
    const artifact = parsed.data;
    if (artifact.slug !== path.basename(filename, path.extname(filename))) {
      throw new Error(`${filename}: slug must match the filename`);
    }
    const previous = records.get(artifact.slug);
    if (previous) {
      throw new Error(`${filename}: duplicate slug in ${previous.sourceFile}`);
    }
    records.set(artifact.slug, { ...artifact, sourceFile: filename });
  }

  if (!records.size) {
    throw new Error(`No Linux artifacts found in ${LINUX_DIRECTORY}`);
  }
  for (const artifact of records.values()) {
    const seen = new Set([artifact.slug]);
    for (const target of artifact.related) {
      if (!records.has(target) || seen.has(target)) {
        throw new Error(
          `${artifact.sourceFile}: invalid related artifact "${target}"`
        );
      }
      seen.add(target);
    }
  }

  // Unranked additions follow the curated entries in their category.
  return [...records.values()].toSorted(
    (a, b) => a.order - b.order || a.slug.localeCompare(b.slug, "en")
  );
}

function linuxSources() {
  // Vite tracks edits and new files in dev. The sitemap also runs outside Vite.
  if (import.meta.env?.DEV) {
    const sources = import.meta.glob<string>(
      "/src/content/linux/**/*.{yaml,yml}",
      {
        eager: true,
        import: "default",
        query: "?raw",
      }
    );
    return Object.fromEntries(
      Object.entries(sources).map(([file, source]) => [file.slice(1), source])
    );
  }
  return Object.fromEntries(
    globSync(`${LINUX_DIRECTORY}/**/*.{yaml,yml}`).map((file) => [
      file.replaceAll("\\", "/"),
      readFileSync(file, "utf-8"),
    ])
  );
}

export const linuxArtifacts = parseLinuxArtifacts(linuxSources());

export function linuxKeywords(artifact: LinuxArtifact) {
  return [
    artifact.category,
    artifact.format,
    ...artifact.paths.map((entry) => entry.path),
    ...artifact.fields.map((field) => field.name),
  ].join(" ");
}
