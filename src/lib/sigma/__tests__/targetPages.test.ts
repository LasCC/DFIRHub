import { describe, expect, it } from "vitest";

import { getBackend } from "../backends";
import { targetPipelines, sharedPipelines } from "../pipelines";
import { exampleQuery, targetPages } from "../targetPages";

const MAX_TITLE_LENGTH = 60;
const BRAND_SUFFIX_LENGTH = " | DFIRHub".length;
const MAX_DESCRIPTION_LENGTH = 160;

describe("converter target pages", () => {
  it("has a converted query and an available pipeline for every example", () => {
    for (const { examples } of targetPages) {
      for (const example of examples) {
        expect(getBackend(example.backend), example.backend).toBeDefined();
        expect(exampleQuery(example)).not.toBe("");
        if (example.pipeline) {
          expect([
            ...sharedPipelines,
            ...Object.keys(targetPipelines([example.backend])),
          ]).toContain(example.pipeline);
        }
      }
    }
  });

  it("shows the process field names that the examples use", () => {
    for (const { fields, examples, slug } of targetPages) {
      const queries = examples.map(exampleQuery).join("\n");
      const names = fields.rows
        .filter(([field]) => field === "Image" || field === "CommandLine")
        .flatMap(([, ...columns]) => columns);
      expect(names.length, slug).toBeGreaterThan(0);
      for (const name of names) {
        expect(queries, slug).toContain(name);
      }
    }
  });

  it("fits titles and descriptions in a search result", () => {
    for (const { title, description, slug } of targetPages) {
      expect(title.length + BRAND_SUFFIX_LENGTH, slug).toBeLessThanOrEqual(
        MAX_TITLE_LENGTH
      );
      expect(description.length, slug).toBeLessThanOrEqual(
        MAX_DESCRIPTION_LENGTH
      );
    }
  });

  it("gives every field row a value per column", () => {
    for (const { fields, slug } of targetPages) {
      for (const row of fields.rows) {
        expect(row, slug).toHaveLength(fields.columns.length + 1);
      }
    }
  });
});
