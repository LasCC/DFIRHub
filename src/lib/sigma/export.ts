import type JSZip from "jszip";

import { queryFileName } from "./backends";
import { packageMetadata } from "./metadata";
import type { ParsedRule } from "./parse-rule";
import { generateReadme, generateTestCases } from "./templates";
import type { ExportPackageOptions } from "./types";

export class DetectionPackageExporter {
  private readonly zipModule = import("jszip");

  async buildDownload(rule: ParsedRule, conversions: Map<string, string>) {
    const metadata = packageMetadata(rule);
    const zip = await this.generate({ rule: rule.text, conversions, metadata });
    const blob = await zip.generateAsync({ type: "blob" });
    const filename = `${metadata.title.toLowerCase().replaceAll(/\s+/gu, "-")}.zip`;
    return { blob, filename };
  }

  async generate(options: ExportPackageOptions): Promise<JSZip> {
    const { default: Zip } = await this.zipModule;
    const zip = new Zip();

    // Original Sigma rule
    zip.file("rule.yml", options.rule);

    // Converted queries
    for (const [backend, query] of options.conversions) {
      zip.file(queryFileName(backend), query);
    }

    // README with metadata
    zip.file("README.md", generateReadme(options));

    // Test case template
    zip.file("test-cases.md", generateTestCases(options));

    return zip;
  }
}
