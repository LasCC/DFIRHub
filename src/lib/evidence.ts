import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "astro/zod";
import { load } from "js-yaml";

import { categoryImage } from "./categoryArtwork";
import { argumentError, liveArguments } from "./liveQuery";
import { RESULT_KINDS } from "./references";

export const catalogs = [
  {
    id: "linux",
    kind: "Linux",
    intro:
      "Trace logins, web requests and process activity on a live Linux host or in collected files.",
  },
  {
    id: "containers",
    kind: "Container",
    intro:
      "Trace Docker and Podman activity, compare images and match runtime records to pods.",
  },
  {
    id: "kubernetes",
    kind: "Kubernetes",
    intro:
      "Follow API requests, pod restarts and workload owners across the cluster.",
  },
  {
    id: "cloud",
    kind: "Cloud",
    intro:
      "Trace sign-ins, resource changes and data access across AWS, Azure, Google Cloud and other providers.",
  },
] as const;
type Catalog = (typeof catalogs)[number];

// Directory names are also stable IDs for shared provider filters.
export const cloudProviders = new Map([
  ["aws", "AWS"],
  ["azure", "Azure and Entra"],
  ["gcp", "Google Cloud"],
  ["alibaba", "Alibaba Cloud"],
  ["cloudflare", "Cloudflare"],
  ["github", "GitHub"],
  ["workspace", "Google Workspace"],
  ["ibm", "IBM Cloud"],
  ["m365", "Microsoft 365"],
  ["okta", "Okta"],
  ["oci", "Oracle Cloud"],
  ["scaleway", "Scaleway"],
  ["snowflake", "Snowflake"],
]);

function cloudProvider(filename: string) {
  const id = filename.split("/")[3];
  const label = cloudProviders.get(id);
  if (!label) {
    throw new Error(`${filename}: unknown cloud provider`);
  }
  return { id, label };
}

const text = z.string().regex(/\S/u, "Expected non-empty text");
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
const artwork = text.refine((value) => categoryImage(value), "Unknown artwork");
const query = z.strictObject({
  label: text,
  command: text,
  note: text,
});

const samples = z
  .array(z.string().regex(/^[a-z0-9-]+\.(?:jsonl?|txt)$/u))
  .min(1);

const artifactSchema = z.strictObject({
  name: text,
  slug,
  category: artwork,
  icon: artwork,
  order: z.int().positive().default(Number.MAX_SAFE_INTEGER),
  summary: text,
  format: text,
  fields: z.array(z.strictObject({ name: text, meaning: text })).min(1),
  limit: text,
  observation: text.optional(),
  samples: samples.optional(),
  offline: query,
  related: z
    .array(z.string().regex(/^(?:[a-z]+\/)?[a-z0-9]+(?:-[a-z0-9]+)*$/u))
    .min(1),
  sources: z
    .array(
      z.strictObject({ label: text, url: z.url({ protocol: /^https$/u }) })
    )
    .min(2),
});

// Only prefill concrete paths chosen for this command. An evidence location
// can be a glob, a config file or a different input from the one Bash needs.
const livePaths = z.record(text, text.regex(/^~?\/[^*?<>[\]{}$\r\n]+$/u));
const linuxSchema = artifactSchema
  .extend({
    live: query,
    livePaths: livePaths.optional(),
    keywords: text.default(""),
    paths: z
      .array(z.strictObject({ path: text.regex(/^~?\//u), note: text }))
      .min(1),
  })
  .refine(
    ({ live, livePaths: paths }) => {
      if (!paths) {
        return true;
      }
      const args = liveArguments(live.command);
      return Object.entries(paths).every(
        ([name, value]) =>
          args.some((arg) => arg.name === name) && !argumentError(name, value)
      );
    },
    {
      path: ["livePaths"],
      message: "Expected valid paths for editable Live arguments",
    }
  )
  .transform(({ paths, ...artifact }) => ({
    ...artifact,
    locations: paths.map(({ path: locator, note }) => ({
      kind: "file" as const,
      locator,
      note,
    })),
  }));

const runtimeSchema = artifactSchema.extend({
  keywords: text,
  locations: z
    .array(
      z.strictObject({
        kind: z.enum(["api", "file", "journal", "config", "export"]),
        locator: text,
        note: text,
      })
    )
    .min(1),
  live: query.optional(),
});

const cloudSchema = runtimeSchema.omit({ live: true }).extend({
  samples,
});

const schemas = {
  linux: linuxSchema,
  containers: runtimeSchema,
  kubernetes: runtimeSchema,
  cloud: cloudSchema,
};

export type EvidenceArtifact = z.infer<typeof runtimeSchema> & {
  livePaths?: z.infer<typeof livePaths>;
  sourceFile: string;
  catalog: Catalog;
  provider?: ReturnType<typeof cloudProvider>;
  href: string;
};

// Local references use a slug. Cross-catalog links include the platform.
function relatedPath(artifact: EvidenceArtifact, target: string) {
  return target.includes("/")
    ? `/${target}`
    : `/${artifact.catalog.id}/${target}`;
}

export function parseEvidence(files: Record<string, string>) {
  const records = new Map<string, EvidenceArtifact>();
  for (const [filename, source] of Object.entries(files)) {
    const catalog = catalogs.find(({ id }) =>
      filename.startsWith(`src/content/${id}/`)
    );
    if (!catalog) {
      throw new Error(`${filename}: unknown catalog`);
    }
    const schema = schemas[catalog.id];
    const parsed = schema.safeParse(load(source, { filename, maxAliases: 0 }));
    if (!parsed.success) {
      throw new Error(`${filename}\n${z.prettifyError(parsed.error)}`);
    }
    const artifact = parsed.data;
    if (artifact.slug !== path.basename(filename, path.extname(filename))) {
      throw new Error(`${filename}: slug must match the filename`);
    }
    const href = `${RESULT_KINDS[catalog.kind].path}/${artifact.slug}`;
    const previous = records.get(href);
    if (previous) {
      throw new Error(`${filename}: duplicate slug in ${previous.sourceFile}`);
    }
    const provider =
      catalog.id === "cloud" ? cloudProvider(filename) : undefined;
    records.set(href, {
      ...artifact,
      catalog,
      provider,
      href,
      sourceFile: filename,
    });
  }

  if (!records.size) {
    throw new Error("No artifacts found");
  }
  for (const artifact of records.values()) {
    const seen = new Set([artifact.href]);
    for (const target of artifact.related) {
      const href = relatedPath(artifact, target);
      if (!records.has(href) || seen.has(href)) {
        throw new Error(
          `${artifact.sourceFile}: invalid related artifact "${target}"`
        );
      }
      seen.add(href);
    }
  }
  return [...records.values()].toSorted(
    (a, b) => a.order - b.order || a.slug.localeCompare(b.slug, "en")
  );
}

function evidenceSources() {
  // Keep the Vite watcher and standalone sitemap loader on the same files.
  if (import.meta.env?.DEV) {
    const sources = import.meta.glob<string>(
      "/src/content/{linux,containers,kubernetes,cloud}/**/*.{yaml,yml}",
      { eager: true, import: "default", query: "?raw" }
    );
    return Object.fromEntries(
      Object.entries(sources).map(([file, source]) => [file.slice(1), source])
    );
  }
  return Object.fromEntries(
    catalogs.flatMap(({ id }) =>
      globSync(`src/content/${id}/**/*.{yaml,yml}`).map((file) => [
        file.replaceAll("\\", "/"),
        readFileSync(file, "utf-8"),
      ])
    )
  );
}

export const evidence = parseEvidence(evidenceSources());
export function catalogEntries(id: Catalog["id"]) {
  const entries = evidence.filter(({ catalog }) => catalog.id === id);
  if (!entries.length) {
    throw new Error(`No artifacts found in src/content/${id}`);
  }
  return entries;
}

export function relatedLinks(artifact: EvidenceArtifact) {
  return artifact.related.map((target) => {
    const href = relatedPath(artifact, target);
    const entry = evidence.find((item) => item.href === href);
    if (!entry) {
      throw new Error(`Unknown artifact: ${href}`);
    }
    return { href, label: entry.name };
  });
}

export function evidenceKeywords(artifact: EvidenceArtifact) {
  return [
    artifact.catalog.id,
    artifact.provider?.id,
    artifact.provider?.label,
    artifact.catalog.id === "kubernetes" ? "k8s" : "",
    artifact.keywords,
    artifact.category,
    artifact.format,
    ...artifact.locations.map(({ locator }) => locator),
    ...artifact.fields.map((field) => field.name),
  ]
    .filter(Boolean)
    .join(" ");
}
