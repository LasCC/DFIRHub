import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import JSZip from "jszip";

import { parseRule, isMapping } from "../src/lib/sigma/parse-rule";
import {
  SIGMAHQ_VALIDATOR_DATA_MODULES,
  SIGMA_RULES_DATA_FILE,
  SIGMA_RULES_DIRECTORY,
  SIGMA_RULES_INDEX_FILE,
  SIGMA_RULES_META_FILE,
  SIGMA_RULES_VALIDATORS_DIRECTORY,
} from "../src/lib/sigma/paths";
import type { SigmaRuleEntry } from "../src/lib/sigma/types";

interface SigmaMeta {
  releaseTag: string;
  generatedAt: string;
  ruleCount: number;
}

const OUTPUT_DIR = path.join(
  import.meta.dirname,
  "..",
  "public",
  SIGMA_RULES_DIRECTORY
);
const GITHUB_API = "https://api.github.com/repos/SigmaHQ/sigma/releases";
const VALIDATOR_DATA_DIR = path.join(
  OUTPUT_DIR,
  SIGMA_RULES_VALIDATORS_DIRECTORY
);
const VALIDATOR_DATA_BASE_URL =
  "https://raw.githubusercontent.com/SigmaHQ/pySigma-validators-sigmaHQ/refs/heads/main/tools";
const VALIDATOR_DATA_FILES = Object.values(SIGMAHQ_VALIDATOR_DATA_MODULES);

async function getLatestRelease(): Promise<{
  tag: string;
  zipUrl: string;
}> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "DFIRHub-SigmaIndex",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const res = await fetch(`${GITHUB_API}?per_page=20`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API error: ${res.status} ${res.statusText}`);
  }

  const releases = (await res.json()) as {
    tag_name: string;
    assets: { name: string; browser_download_url: string }[];
  }[];

  // Find latest release with tag pattern r* that has a core+ zip
  for (const release of releases) {
    if (!release.tag_name.startsWith("r")) {
      continue;
    }

    const archives = release.assets.filter((asset) =>
      asset.name.endsWith(".zip")
    );
    const archive =
      archives.find((asset) => asset.name.includes("sigma_all_rules")) ??
      // Fallback: any zip asset with "core+" or "core" in the name
      archives.find((asset) => asset.name.includes("core")) ??
      // Last fallback: first zip asset
      archives[0];
    if (archive) {
      return { tag: release.tag_name, zipUrl: archive.browser_download_url };
    }
  }

  throw new Error("No suitable SigmaHQ release found");
}

function indexEntry(content: string, filename: string): SigmaRuleEntry | null {
  const { documents } = parseRule(content);
  if (!documents) {
    console.warn(`Skipping malformed rule: ${filename}`);
    return null;
  }
  const [doc] = documents;
  if (!isMapping(doc)) {
    return null;
  }
  const id = String(doc.id ?? "");
  const title = String(doc.title ?? "");
  if (!(id && title)) {
    return null;
  }

  const logsource = (doc.logsource ?? {}) as Record<string, string>;
  const rawTags = Array.isArray(doc.tags) ? doc.tags : [];

  return {
    author: String(doc.author ?? ""),
    date: String(doc.date ?? ""),
    description: String(doc.description ?? ""),
    filename,
    id,
    level: String(doc.level ?? "medium"),
    logsource: {
      category: logsource.category,
      product: logsource.product,
      service: logsource.service,
    },
    status: String(doc.status ?? ""),
    tags: rawTags.map(String),
    title,
  };
}

async function checkExistingMeta(): Promise<SigmaMeta | null> {
  try {
    const content = await readFile(
      path.join(OUTPUT_DIR, SIGMA_RULES_META_FILE),
      "utf-8"
    );
    return JSON.parse(content) as SigmaMeta;
  } catch {
    return null;
  }
}

async function downloadValidatorData(): Promise<void> {
  await mkdir(VALIDATOR_DATA_DIR, { recursive: true });
  await Promise.all(
    VALIDATOR_DATA_FILES.map(async (filename) => {
      const res = await fetch(`${VALIDATOR_DATA_BASE_URL}/${filename}`);
      if (!res.ok) {
        throw new Error(
          `Failed to download validator data ${filename}: ${res.status}`
        );
      }
      const data = (await res.json()) as unknown;
      await writeFile(
        path.join(VALIDATOR_DATA_DIR, filename),
        JSON.stringify(data)
      );
    })
  );
  console.log(`Validator data written to ${VALIDATOR_DATA_DIR}`);
}

async function* readRules(files: [string, JSZip.JSZipObject][]) {
  for (const [name, file] of files) {
    yield file.async("text").then((content) => [name, content] as const);
  }
}

async function main() {
  await downloadValidatorData();

  console.log("Fetching latest SigmaHQ release...");
  const { tag, zipUrl } = await getLatestRelease();
  console.log(`Found release: ${tag}`);

  // Check if we already have this version
  const existingMeta = await checkExistingMeta();
  if (existingMeta?.releaseTag === tag) {
    console.log(`Already up to date (${tag}). Skipping.`);
    return;
  }

  console.log(`Downloading ZIP from: ${zipUrl}`);
  const zipRes = await fetch(zipUrl);
  if (!zipRes.ok) {
    throw new Error(`Failed to download ZIP: ${zipRes.status}`);
  }

  const zipBuffer = await zipRes.arrayBuffer();
  console.log(
    `Downloaded ${(zipBuffer.byteLength / 1024 / 1024).toFixed(1)}MB`
  );

  const zip = await JSZip.loadAsync(zipBuffer);
  const index: SigmaRuleEntry[] = [];
  const rules: Record<string, string> = {};

  const files = Object.entries(zip.files).filter(
    ([name, file]) => name.endsWith(".yml") && !file.dir
  );
  console.log(`Processing ${files.length} YAML files...`);

  for await (const [name, content] of readRules(files)) {
    const entry = indexEntry(content, name);
    if (entry) {
      index.push(entry);
      rules[entry.id] = content;
    }
  }

  console.log(
    `Processed: ${index.length}, Skipped: ${files.length - index.length}`
  );

  // Sort by title for consistent output
  index.sort((a, b) => a.title.localeCompare(b.title));

  const meta: SigmaMeta = {
    generatedAt: new Date().toISOString(),
    releaseTag: tag,
    ruleCount: index.length,
  };

  await mkdir(OUTPUT_DIR, { recursive: true });

  await Promise.all([
    writeFile(
      path.join(OUTPUT_DIR, SIGMA_RULES_INDEX_FILE),
      JSON.stringify(index)
    ),
    writeFile(
      path.join(OUTPUT_DIR, SIGMA_RULES_DATA_FILE),
      JSON.stringify(rules)
    ),
    writeFile(
      path.join(OUTPUT_DIR, SIGMA_RULES_META_FILE),
      JSON.stringify(meta, null, 2)
    ),
  ]);

  console.log(`Written to ${OUTPUT_DIR}:`);
  console.log(`  index.json: ${index.length} rules`);
  console.log(`  rules.json: ${Object.keys(rules).length} full YAML entries`);
  console.log(`  meta.json: ${meta.releaseTag}`);
}

main().catch((error) => {
  console.error("Failed to build sigma index:", error);
  process.exit(1);
});
