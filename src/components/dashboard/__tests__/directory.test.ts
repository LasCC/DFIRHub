import { describe, expect, it } from "vitest";

import type { Reference } from "@/lib/dashboard";

import { resolveCards } from "../AccessCards";
import { filterDirectory, initialQuery, parseQuery } from "../directory";

const event: Reference = {
  kind: "EventLog",
  category: "Security",
  name: "4624 Successful logon",
  url: "/eventlogs/security/4624",
  location: "Security.evtx",
  description: "A successful logon.",
};
const artifact: Reference = {
  kind: "Artifact",
  category: "Windows",
  name: "Prefetch",
  url: "/artifact/prefetch",
  location: "C:\\Windows\\prefetch\\*.pf",
  description: "Program execution.",
};
const rows = [
  {
    ...event,
    name: "4625 Failed logon",
    url: "/eventlogs/security/4625",
    description: "Compare to 4624.",
  },
  artifact,
  event,
];
describe("dashboard directory", () => {
  it("ranks exact IDs above references in notes and searches across columns", () => {
    expect(filterDirectory(rows, { ...initialQuery, q: "4624" })[0]).toBe(
      event
    );
    expect(
      filterDirectory(rows, { ...initialQuery, q: "WINDOWS *.pf execution" })
    ).toEqual([artifact]);
    expect(
      filterDirectory(rows, { ...initialQuery, type: "Registry", q: "Windows" })
    ).toEqual([]);
  });
  it("matches complete event IDs across channels and sorts them numerically", () => {
    const sysmon = {
      ...event,
      name: "1 Process creation",
      category: "Sysmon",
      url: "/eventlogs/sysmon/1",
    };
    const file = {
      ...sysmon,
      name: "11 File creation",
      url: "/eventlogs/sysmon/11",
    };
    const other = {
      ...event,
      name: "1 Clock",
      category: "System",
      url: "/eventlogs/system/1",
    };
    const events = [file, sysmon, other];
    expect(
      filterDirectory(events, { ...initialQuery, q: "Event ID 1" })
    ).toEqual([sysmon, other]);
    expect(
      filterDirectory(events, { ...initialQuery, q: "Sysmon EID 1" })
    ).toEqual([sysmon]);
    expect(filterDirectory(events, { ...initialQuery, q: "1" })).toEqual([
      sysmon,
      other,
      file,
    ]);
    expect(filterDirectory(events, { ...initialQuery, sort: "name" })).toEqual([
      other,
      sysmon,
      file,
    ]);
  });
  it("only accepts known sorts, types and positive page numbers", () => {
    expect(
      parseQuery(new URLSearchParams("type=unknown&sort=__proto__&page=-2"))
    ).toEqual(initialQuery);
    const query = parseQuery(
      new URLSearchParams("type=EventLog&sort=name&page=2")
    );
    expect(query.page).toBe(2);
    expect(filterDirectory(rows, query)).toEqual([event, rows[0]]);
    expect(filterDirectory(rows, { ...query, sort: "-name" })).toEqual([
      rows[0],
      event,
    ]);
  });
  it("keeps unique shortcuts and restores built-in destinations after a saved page disappears", () => {
    const cards = ["/artifacts", "/registry", "/eventlogs"].map((href) => ({
      href,
      name: href,
      source: "artifacts",
      caption: "",
    }));
    const saved = { ...cards[0], href: artifact.url };
    const order = [saved.href, "/eventlogs", "/registry", "/registry"];
    expect(resolveCards(order, cards, [saved])).toEqual([
      saved,
      cards[2],
      cards[1],
    ]);
    expect(resolveCards(order, cards, [])).toEqual([
      cards[2],
      cards[1],
      cards[0],
    ]);
    expect(resolveCards(["https://example.com/"], cards, [])).toEqual(cards);
  });
});
