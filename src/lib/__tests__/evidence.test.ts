import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

import { dump, load } from "js-yaml";
import { describe, expect, it } from "vitest";

import { categoryImage } from "../categoryArtwork";
import {
  catalogEntries,
  evidence,
  parseEvidence,
  relatedLinks,
} from "../evidence";
import { evidencePages } from "../families/evidence";
import { NAV_ITEMS } from "../navigation";
import { getSiteCounts } from "../siteCounts";

describe("Synthetic evidence", () => {
  it.each(["linux", "containers", "kubernetes"] as const)(
    "publishes the files used by %s offline queries",
    (id) => {
      const directory = `public/samples/${id}`;
      const files = new Set<string>();
      for (const { samples, offline, slug } of catalogEntries(id)) {
        for (const file of samples ?? []) {
          expect(offline.command, slug).toContain(`./${file}`);
          const text = readFileSync(`${directory}/${file}`, "utf-8").trim();
          expect(text, slug).toBeTruthy();
          if (file.endsWith(".jsonl")) {
            for (const line of text.split("\n")) {
              expect(JSON.parse(line), slug).toBeTypeOf("object");
            }
          } else if (file.endsWith(".json")) {
            expect(JSON.parse(text), slug).toBeTypeOf("object");
          }
          files.add(file);
        }
      }
      expect([...files].toSorted()).toEqual(readdirSync(directory).toSorted());
    }
  );

  function linuxTimeline(slug: string) {
    const entry = evidence.find((item) => item.href === `/linux/${slug}`);
    const filter = entry?.offline.command.split("'")[1];
    if (!entry?.samples || !filter) {
      throw new Error(`Missing timeline example for ${slug}`);
    }
    return execFileSync("jq", ["-r", filter, ...entry.samples], {
      cwd: "public/samples/linux",
      encoding: "utf-8",
    })
      .trim()
      .split("\n");
  }

  it.runIf(spawnSync("jq", ["--version"]).status === 0)(
    "keeps BloodDesk viewer events separate from startup output and other units",
    () => {
      const sender = "1000\t11111111111141118111111111111111\t2810";
      expect(linuxTimeline("blooddesk-sessions")).toEqual([
        `2025-01-01T00:01:00Z\t${sender}\tauthenticated`,
        `2025-01-01T00:03:00Z\t${sender}\ttook over session`,
        `2025-01-01T00:05:00Z\t${sender}\tdisconnected`,
      ]);
    }
  );

  it.runIf(spawnSync("jq", ["--version"]).status === 0)(
    "keeps KuKu Remote session times and IDs without exposing paths or daemon events",
    () => {
      expect(linuxTimeline("kuku-remote")).toEqual([
        "2025-01-01T00:00:00Z\t1735689600012\tkrps_1\tauth_pin_failed",
        "2025-01-01T00:01:00Z\t1735689660123\tkrps_2\tcontroller_connected",
        "2025-01-01T00:01:00Z\t1735689660456\tkrps_2\tterminal_open",
        "2025-01-01T00:01:10Z\t1735689670000\tkrps_2\tfile_download",
        "2025-01-01T00:02:00Z\t1735689720000\tkrps_2\tcontroller_disconnected",
      ]);
    }
  );

  it.runIf(spawnSync("jq", ["--version"]).status === 0)(
    "keeps request, audit and exec records correlated in the published examples",
    () => {
      // Exercise the filter without passing shell text to a command interpreter.
      const query = (href: string, ...args: string[]) => {
        const entry = evidence.find((item) => item.href === href);
        const filter = entry?.offline.command.split("'")[1];
        if (!entry?.samples || !filter) {
          throw new Error(`Missing example for ${href}`);
        }
        const inputs = entry.samples.filter((file) => !args.includes(file));
        return execFileSync("jq", ["-c", ...args, filter, ...inputs], {
          cwd: `public/samples/${entry.catalog.id}`,
          encoding: "utf-8",
        })
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line));
      };
      expect(
        query("/linux/request-ids", "-s", "--rawfile", "edge", "access.txt")
      ).toMatchObject([
        { proxy: 1, api: 1, sql: 2 },
        { proxy: 1, api: 1, sql: 0 },
        { proxy: 1, api: 1, sql: 1 },
        { proxy: 1, api: 0, sql: 0 },
        { proxy: 1, api: 0, sql: 0 },
      ]);
      expect(
        query(
          "/kubernetes/api-audit",
          "--arg",
          "id",
          "11111111-1111-4111-8111-111111111111"
        )
      ).toMatchObject([
        { stage: "RequestReceived", name: null, code: null },
        { stage: "ResponseComplete", name: "labels", code: 201 },
      ]);
      expect(query("/kubernetes/rbac-bindings")).toMatchObject([
        { ns: "reports", subjects: [{ namespace: "batch" }] },
      ]);
      expect(query("/kubernetes/service-account-activity")).toMatchObject([
        { caller: "system:serviceaccount:batch:exporter", asUser: null },
        { caller: "lab-user", asUser: "system:serviceaccount:batch:exporter" },
      ]);
      expect(query("/containers/docker-exec")).toMatchObject([
        { phase: "exec_create", exit: null },
        { phase: "exec_start", exit: null },
        { phase: "exec_die", exit: "0" },
      ]);
    }
  );
});

describe("Published evidence", () => {
  const counts = getSiteCounts();
  const pages = evidencePages();
  const published = new Set(pages.map(({ props }) => props.page.path));

  it.each([
    ["linux", counts.linuxCount],
    ["containers", counts.containerCount],
    ["kubernetes", counts.kubernetesCount],
    ["cloud", counts.cloudCount],
  ] as const)(
    "publishes one page and share card per %s record",
    (id, count) => {
      const entries = catalogEntries(id);
      const routes = pages.filter(({ params }) => params.platform === id);
      expect(count).toBe(entries.length);
      expect(routes).toHaveLength(entries.length);
      expect(NAV_ITEMS.find((item) => item.key === id)?.href).toBe(`/${id}`);
      expect(existsSync(`public/sources/${id}.svg`)).toBe(true);
      const bySlug = new Map(
        routes.map(({ params, props }) => [params.slug, props.page])
      );
      for (const entry of entries) {
        expect(bySlug.get(entry.slug), entry.href).toMatchObject({
          path: `/${id}/${entry.slug}`,
          imagePath: `/og${entry.href}.png`,
          noindex: false,
          link: { name: entry.name },
        });
        expect(
          existsSync(`public${categoryImage(entry.icon)}`),
          entry.href
        ).toBe(true);
        const links = relatedLinks(entry);
        expect(links, entry.href).toHaveLength(entry.related.length);
        for (const { href } of links) {
          expect(published.has(href), `${entry.href} → ${href}`).toBe(true);
        }
      }
    }
  );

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
          /\$\{(?:CTX|DCTX|PCTX|BUILDER|CRI_ENDPOINT|FROM):\?/u
        );
      }
    }
  });
});
