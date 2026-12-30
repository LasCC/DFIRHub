import { globSync, readFileSync } from "node:fs";
import path from "node:path";

import { z } from "astro/zod";
import { load } from "js-yaml";

import { quoteBashSingle } from "./commandText";
import { evidenceTypes as kinds } from "./frameworkArtwork";
import { AI_FRAMEWORK_PATH } from "./routes";
import { createSlug } from "./slug";

export { evidenceTypes as kinds } from "./frameworkArtwork";
export const scopes = {
  Target: "Target system",
  Runtime: "Framework host or worker",
  Controller: "Controller or operator",
} as const;
export const platforms = [
  "Windows",
  "Linux",
  "macOS",
  "Container",
  "Cross-platform",
] as const;

export const registryActions = [
  "Read",
  "Write",
  "Read and write",
  "Delete",
  "Write or delete",
] as const;

const text = z.string().trim().min(1);
const relativeSource =
  /^(?!.*(?:^|\/)\.\.?(?:\/|$))[\w.@()+-]+(?:\/[\w.@()+-]+)*#L(?<start>[1-9]\d*)(?:-L(?<end>[1-9]\d*))?$/u;
function isLineReference(source: string) {
  const match = relativeSource.exec(source)?.groups;
  return !!match && (!match.end || Number(match.end) >= Number(match.start));
}
function citedLine(source: string, ranges: string[]) {
  const [file, line] = source.split("#L");
  return ranges.some((range) => {
    const [sourceFile, lines] = range.split("#L");
    if (sourceFile !== file || !lines) {
      return false;
    }
    const [start, end = start] = lines.split("-L").map(Number);
    return start <= Number(line) && Number(line) <= end;
  });
}
const unique = (values: string[]) => new Set(values).size === values.length;
const huntSchema = z.union([
  z
    .strictObject({
      input: text,
      pattern: text.regex(/^[^\r\n]+$/u),
    })
    .transform(({ input, pattern }) => ({
      input,
      engine: "ripgrep" as const,
      pattern,
      query: `rg --no-config --crlf -n -e ${quoteBashSingle(pattern)} events.log`,
    })),
  z
    .strictObject({
      input: text,
      dialect: z.enum(["PostgreSQL", "SQLite"]),
      sql: text.regex(/^SELECT\s[^;]+;?$/iu),
    })
    .transform(({ input, sql, dialect }) => ({
      input,
      engine: dialect,
      query: sql,
    })),
  z
    .strictObject({
      input: text,
      yara: text.regex(/^rule [a-zA-Z_]\w*\s*\{[^{}]+\}$/u),
    })
    .transform(({ input, yara }) => ({
      input,
      engine: "YARA" as const,
      query: yara,
    })),
]);
const findingSchema = z
  .strictObject({
    title: text,
    shortcut: text.optional(),
    kind: z.enum(kinds),
    also: z.array(z.enum(["Command", "Persistence"])).default([]),
    registryAction: z.enum(registryActions).optional(),
    platform: z.enum(platforms),
    scope: z.enum(["Target", "Runtime", "Controller"]),
    indicators: z.array(text).min(1).refine(unique, "Duplicate indicator"),
    hunt: huntSchema,
    syntax: z.enum(["bash", "batch", "powershell", "xml", "sql"]).optional(),
    match: z.strictObject({
      text,
      source: text.refine(isLineReference).regex(/#L[1-9]\d*$/u),
    }),
    check: text,
    caveat: text,
    sources: z
      .array(
        z.union([
          text.refine(isLineReference, "Expected path#Lx-Ly"),
          z.url({ protocol: /^https$/u }),
        ])
      )
      .min(1)
      .refine(unique, "Duplicate citation"),
    basis: z.enum(["Source", "Deployment example"]).default("Source"),
  })
  .refine(
    ({ scope, basis }) => scope !== "Target" || basis === "Source",
    "A deployment example cannot establish a target hunt"
  )
  .refine(
    ({ kind, also }) => unique([kind, ...also]),
    "Duplicate finding category"
  )
  .refine(
    ({ kind, registryAction, platform }) =>
      kind === "Registry"
        ? !!registryAction && platform === "Windows"
        : !registryAction,
    "Every Registry finding needs a Windows operation, other findings must omit it"
  )
  .refine(
    ({ indicators, match }) => indicators.includes(match.text),
    "The source match must be one of the listed indicators"
  )
  .refine(
    ({ sources, match }) => citedLine(match.source, sources),
    "The source match must land within a cited range in the reviewed revision"
  );
const schema = z.strictObject({
  slug: text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u),
  name: text,
  repo: text.regex(/^[\w-]+\/[\w.-]+$/u),
  revision: text.regex(/^[a-f0-9]{40}$/u),
  summary: text,
  limits: text,
  findings: z.array(findingSchema).min(1),
});
export function parseFramework(filename: string, source: string) {
  const result = schema.safeParse(load(source, { filename, maxAliases: 0 }));
  if (!result.success) {
    throw new Error(`${filename}\n${z.prettifyError(result.error)}`);
  }
  const data = result.data;
  if (path.basename(filename, ".yaml") !== data.slug) {
    throw new Error(`${filename}: slug mismatch`);
  }
  const root = `https://github.com/${data.repo}`;
  const blob = `${root}/blob/${data.revision}/`;
  const href = AI_FRAMEWORK_PATH + "/" + data.slug;
  const findings = data.findings.map((f) => ({
    ...f,
    id: createSlug(f.title),
    match: { text: f.match.text, source: blob + f.match.source },
    sources: f.sources.map((s) => (isLineReference(s) ? blob + s : s)),
  }));
  const anchors = findings.map((f) => f.id);
  if (!unique(anchors) || anchors.includes("")) {
    throw new Error(`${filename}: invalid finding anchors`);
  }
  return {
    ...data,
    findings,
    href,
    sourceFile: filename,
    upstream: `${root}/tree/${data.revision}`,
  };
}
export type Framework = ReturnType<typeof parseFramework>;
export type Finding = Framework["findings"][number];

export const findingKinds = (finding: Finding) => [
  finding.kind,
  ...finding.also,
];

export function frameworkKeywords(profile: Framework) {
  return [
    "AI Framework",
    profile.repo,
    ...new Set(
      profile.findings.flatMap((f) => [
        f.title,
        f.shortcut ?? "",
        f.kind,
        ...f.also,
        f.scope,
        f.platform,
        f.registryAction ?? "",
        f.hunt.engine,
        f.hunt.input,
        ...f.indicators,
      ])
    ),
  ].join(" ");
}

function profileFiles(): [string, string][] {
  if (import.meta.env?.DEV) {
    const files = import.meta.glob<string>("/src/content/ai-framework/*.yaml", {
      eager: true,
      import: "default",
      query: "?raw",
    });
    return Object.entries(files).map(([file, source]) => [
      file.slice(1),
      source,
    ]);
  }
  return globSync("src/content/ai-framework/*.yaml").map((file) => [
    file.replaceAll("\\", "/"),
    readFileSync(file, "utf-8"),
  ]);
}
export const frameworks = profileFiles()
  .map(([file, data]) => parseFramework(file, data))
  .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
if (!frameworks.length || !unique(frameworks.map((f) => f.slug))) {
  throw new Error("Expected distinct AI framework profiles");
}

export const targetHunts = frameworks.flatMap(
  ({ name, repo, revision, href, findings }) =>
    findings
      .filter((f) => f.scope === "Target")
      .map((f) => ({
        framework: name,
        repo,
        revision,
        href: href + "?scope=target#" + f.id,
        ...f,
      }))
);
