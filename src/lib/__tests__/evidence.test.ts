import { existsSync, readFileSync } from "node:fs";

import { dump, load } from "js-yaml";
import { describe, expect, it } from "vitest";

import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import { searchLookupIndex } from "../../components/search/lookupIndex";
import { categoryImage } from "../categoryArtwork";
import { buildDirectory } from "../dashboard";
import {
  catalogEntries,
  evidence,
  parseEvidence,
  relatedLinks,
} from "../evidence";
import { evidencePages } from "../families/evidence";
import { buildHomeSearchIndex } from "../homeSearch";
import { NAV_ITEMS } from "../navigation";
import { getSiteCounts } from "../siteCounts";

describe("Container, Kubernetes and cloud evidence", () => {
  const counts = getSiteCounts();
  const index = buildHomeSearchIndex();
  const rows = buildDirectory();
  const pages = evidencePages();

  it.each([
    ["containers", "Container", counts.containerCount],
    ["kubernetes", "Kubernetes", counts.kubernetesCount],
    ["cloud", "Cloud", counts.cloudCount],
  ] as const)(
    "connects every %s record to its catalog, search, dashboard and share card",
    (id, kind, count) => {
      const entries = catalogEntries(id);
      const hrefs = entries.map(({ href }) => href).toSorted();
      expect(hrefs.length).toBeGreaterThan(0);
      expect(count).toBe(entries.length);
      expect(NAV_ITEMS.find((item) => item.key === id)?.href).toBe(`/${id}`);
      expect(existsSync(`public/sources/${id}.svg`)).toBe(true);
      expect(
        index
          .filter((item) => item.k === kind)
          .map((item) => item.h)
          .toSorted()
      ).toEqual(hrefs);
      expect(
        filterDirectory(rows, { ...initialQuery, type: kind })
          .map((row) => row.url)
          .toSorted()
      ).toEqual(hrefs);
      for (const entry of entries) {
        const page = pages.find(
          ({ params }) => params.platform === id && params.slug === entry.slug
        )?.props.page;
        expect(page?.path).toBe(entry.href);
        expect(page?.imagePath).toBe(`/og${entry.href}.png`);
        expect(existsSync(`public${categoryImage(entry.icon)}`)).toBe(true);
        expect(
          relatedLinks(entry).every((link) =>
            evidence.some((target) => target.href === link.href)
          )
        ).toBe(true);
      }
    }
  );

  it("finds collector names, alternate locations and API fields", () => {
    for (const [term, href] of [
      ["crictl", "/containers/cri-inventory"],
      ["hostconfig.json", "/containers/docker-mounts"],
      ["repodigests", "/containers/image-identity"],
      ["pods/exec", "/kubernetes/api-audit"],
      ["k8s", "/kubernetes/cri-logs"],
      ["ownerreferences", "/kubernetes/owner-chain"],
      ["assumerole", "/cloud/aws-sts"],
      ["storagebloblogs", "/cloud/azure-blob"],
      ["tabledataread", "/cloud/gcp-bigquery"],
      ["gcp", "/cloud/gcp-activity"],
      ["authn_event_id", "/cloud/snowflake-access"],
    ]) {
      expect(
        searchLookupIndex(index, term).some((hit) => hit.h === href),
        term
      ).toBe(true);
      expect(
        filterDirectory(rows, { ...initialQuery, q: term }).some(
          (hit) => hit.url === href
        ),
        term
      ).toBe(true);
    }
  });

  it("scopes duplicate slugs by platform and validates qualified links", () => {
    const template = load(
      readFileSync(catalogEntries("containers")[0].sourceFile, "utf-8")
    ) as Record<string, unknown>;
    const sample = (...related: string[]) =>
      dump({ ...template, slug: "example", related });
    const files = {
      "src/content/containers/example.yaml": sample("kubernetes/example"),
      "src/content/kubernetes/example.yaml": sample("containers/example"),
    };
    expect(parseEvidence(files)).toHaveLength(2);
    for (const related of [
      ["containers/example"],
      ["kubernetes/missing"],
      ["kubernetes/example", "kubernetes/example"],
    ]) {
      expect(() =>
        parseEvidence({
          ...files,
          "src/content/containers/example.yaml": sample(...related),
        })
      ).toThrow(/invalid related/u);
    }
  });

  it("keeps the audit log offline and makes each live target explicit", () => {
    for (const entry of [
      ...catalogEntries("containers"),
      ...catalogEntries("kubernetes"),
    ]) {
      if (entry.slug === "api-audit") {
        expect(entry.live).toBeUndefined();
      } else {
        expect(entry.live?.command).toMatch(
          /\$\{(?:CTX|DCTX|CRI_ENDPOINT|FROM):\?/u
        );
      }
    }
  });
});
