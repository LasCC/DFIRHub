import { describe, expect, it } from "vitest";

import { RESULT_KINDS } from "@/lib/references";
import type { SearchHitKind } from "@/lib/references";
import { getStaticPaths } from "@/pages/quick-find/[group].json";

import { quickFindGroups } from "../quickFind";

const parts = getStaticPaths();
const suggested =
  parts.find(({ params }) => params.group === "suggestions")?.props.items ?? [];
const index = new Map(
  parts.flatMap(({ props }) =>
    props.items.map((row) => [row.url, row] as const)
  )
);
const data = { suggested, index };
const kinds = Object.keys(RESULT_KINDS) as SearchHitKind[];

describe("quick find", () => {
  it("offers a real example from every library in All, and six within each library", () => {
    const [all] = quickFindGroups(data, null, [], []);
    expect(all.items.map((item) => item.kind)).toEqual(kinds);
    expect(all.items.find((item) => item.kind === "EventLog")?.title).toBe(
      "Event ID 4624: Successful logon"
    );
    expect(
      all.items.find((item) => item.kind === "Collection")?.location
    ).toBeUndefined();
    for (const kind of kinds) {
      const [group] = quickFindGroups(data, kind, [], []);
      expect(group.items).toHaveLength(6);
      expect(group.items.every((item) => item.kind === kind)).toBe(true);
      expect(new Set(group.items.map((item) => item.url)).size).toBe(6);
    }
  });

  it("keeps every option available in a small library full of saved and recent work", () => {
    const pods = suggested.filter((item) => item.kind === "Kubernetes");
    const urls = pods.map((item) => item.url);
    for (const saved of [urls, urls.slice(3)]) {
      const groups = quickFindGroups(
        data,
        "Kubernetes",
        pods.slice(0, 5),
        saved
      );
      expect(
        groups.find((group) => group.label === "Saved")?.items
      ).toHaveLength(saved.length);
      expect(
        groups
          .flatMap((group) => group.items.map((item) => item.url))
          .toSorted()
      ).toEqual(urls.toSorted());
    }
  });
});
