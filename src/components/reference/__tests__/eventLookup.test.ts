import { describe, expect, it } from "vitest";

import { getEventBySlug } from "../../../lib/eventlogs";
import { getStaticPaths } from "../../../pages/event-lookups/[id].txt";
import { parseEventLookup } from "../eventLookup";
import { eventLookupAsset } from "../eventLookupAsset";

function mapValues(slug: string, field: string) {
  const values = getEventBySlug(slug)
    ?.maps.flatMap((map) => map.lookups)
    .find((lookup) => lookup.name === field)?.values;
  if (!values) {
    throw new Error(`Missing ${slug} ${field} lookup`);
  }
  return values;
}

describe("shared event field lookups", () => {
  const files = getStaticPaths();

  it.each([
    ["smbclient-connectivity/30805", "smbclient-connectivity/30807"],
    ["security/4768", "security/4769"],
  ])("shares the Status file between %s and %s", (left, right) => {
    const asset = eventLookupAsset(mapValues(left, "Status"));
    expect(asset).toBeDefined();
    expect(eventLookupAsset(mapValues(right, "Status"))?.id).toBe(asset?.id);
    expect(files.filter(({ params }) => params.id === asset?.id)).toHaveLength(
      1
    );
  });

  it.each([
    ["smbclient-connectivity/30805", "Status"],
    ["security/4769", "Status"],
    ["wmi-activity/5858", "ResultCode"],
  ])("preserves every code and meaning in %s", (slug, field) => {
    const values = mapValues(slug, field);
    const id = eventLookupAsset(values)?.id;
    const file = files.find(({ params }) => params.id === id);
    const entries = parseEventLookup(file?.props.text ?? "", values.length);
    expect(entries.map(({ code, meaning }) => [code, meaning])).toEqual(values);
  });

  it("keeps smaller lookups inline", () => {
    expect(
      eventLookupAsset(mapValues("system/20003", "AddServiceStatus"))
    ).toBeUndefined();
    expect(
      eventLookupAsset(mapValues("smbclient-security/31001", "Status"))
    ).toBeUndefined();
  });

  it("rejects partial files and HTML error pages", () => {
    expect(() => parseEventLookup("Code\tMeaning\n0\tSuccess\n", 2)).toThrow();
    expect(() => parseEventLookup("<html>Not found</html>", 1)).toThrow();
  });
});
