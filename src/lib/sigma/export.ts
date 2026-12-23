import { strToU8, zipSync } from "fflate";

import { queryFileName } from "./backends";
import { packageMetadata } from "./metadata";
import type { ParsedRule } from "./parse-rule";
import { generateReadme, generateTestCases } from "./templates";

export function buildDownload(
  rule: ParsedRule,
  conversions: Map<string, string>
) {
  const metadata = packageMetadata(rule);
  const files: Record<string, Uint8Array> = { "rule.yml": strToU8(rule.text) };
  for (const [backend, query] of conversions) {
    files[queryFileName(backend)] = strToU8(query);
  }
  files["README.md"] = strToU8(generateReadme(metadata, conversions));
  files["test-cases.md"] = strToU8(generateTestCases(metadata));
  const blob = new Blob([zipSync(files, { level: 0 })], {
    type: "application/zip",
  });
  const filename = `${metadata.title.toLowerCase().replaceAll(/\s+/gu, "-")}.zip`;
  return { blob, filename };
}
