import { describe, expect, it } from "vitest";

import { catalogMatches } from "../catalogMatches";

const targets = [
  {
    category: "apps",
    slug: "alias",
    name: "application",
    search: "application prefetch",
  },
  {
    category: "windows",
    slug: "trace",
    name: "prefetch trace",
    search: "prefetch trace windows",
  },
  {
    category: "windows",
    slug: "prefetch",
    name: "prefetch",
    search: "prefetch windows %systemroot%\\prefetch\\*.pf",
  },
];

describe("catalogMatches", () => {
  it("ranks exact and leading names before metadata and keeps the original list intact", () => {
    expect(catalogMatches(targets, "PreFetch").map(({ slug }) => slug)).toEqual(
      ["prefetch", "trace", "alias"]
    );
    expect(catalogMatches(targets, "").map(({ slug }) => slug)).toEqual([
      "alias",
      "trace",
      "prefetch",
    ]);
  });

  it("matches separate search terms across fields and preserves category limits", () => {
    expect(catalogMatches(targets, "  *.pf   Windows  ")).toEqual([targets[2]]);
    expect(catalogMatches(targets, "prefetch", "apps")).toEqual([targets[0]]);
    expect(catalogMatches(targets, "unknown")).toEqual([]);
  });

  it("retains support for legacy scenario links", () => {
    expect(catalogMatches(targets, "", "", { slugs: ["prefetch"] })).toEqual([
      targets[2],
    ]);
  });

  it("puts exact IDs from all channels before other numeric prefixes without matching notes", () => {
    const events = [
      {
        category: "security",
        eventId: "1102",
        name: "log cleared",
        search: "security 1102",
      },
      { category: "system", eventId: "2", name: "other", search: "mentions 1" },
      {
        category: "sysmon",
        eventId: "1",
        name: "process creation",
        search: "sysmon 1 process creation",
      },
      { category: "other", eventId: "1", name: "other", search: "other 1" },
    ];
    expect(catalogMatches(events, "1")).toEqual([
      events[2],
      events[3],
      events[0],
    ]);
    expect(catalogMatches(events, "1", "sysmon")).toEqual([events[2]]);
    expect(catalogMatches(events, "sysmon 1")).toEqual([events[2]]);
    expect(catalogMatches(events, "other 1")).toEqual([events[3]]);
    expect(catalogMatches(events, "process sysmon")).toEqual([events[2]]);
  });
});
