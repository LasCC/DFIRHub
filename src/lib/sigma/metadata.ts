import type { ParsedRule } from "./parse-rule";
import type { ExportPackageOptions } from "./types";

export function techniqueTags(tags: unknown): string[] {
  return Array.isArray(tags)
    ? tags.filter(
        (tag): tag is string =>
          typeof tag === "string" && tag.startsWith("attack.t")
      )
    : [];
}

export function techniqueId(tag: string) {
  return tag.replace("attack.", "").toUpperCase();
}

export function packageMetadata({
  document,
}: ParsedRule): ExportPackageOptions["metadata"] {
  // If parsing fails, use defaults
  return {
    author: typeof document?.author === "string" ? document.author : undefined,
    description:
      typeof document?.description === "string"
        ? document.description
        : undefined,
    level: String(document?.level ?? "unknown"),
    mitre: techniqueTags(document?.tags),
    title: String(document?.title ?? "Sigma Rule"),
  };
}
