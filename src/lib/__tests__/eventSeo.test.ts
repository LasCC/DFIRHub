import { describe, expect, it } from "vitest";

import {
  getEventFields,
  getKeyFields,
  mismatchedSampleId,
} from "../eventFields";
import { getEventLogInsight } from "../eventLogInsights";
import { loadEventLogEvents } from "../eventlogs";
import type { EventLogEvent } from "../eventlogs";
import { getSharedEventLogIds } from "../families/eventLog";
import {
  buildEventLogChooserCopy,
  buildEventLogDescription,
  buildEventLogTitle,
  eventMeaning,
} from "../referenceSeo";
import { buildArticleJsonLd } from "../seo";

const events = loadEventLogEvents();
const choosers = getSharedEventLogIds();
const bySlug = (slug: string) => {
  const match = events.find((event) => event.slug === slug);
  if (!match) {
    throw new Error(`Missing event ${slug}`);
  }
  return match;
};

function describeEvent(event: EventLogEvent) {
  const insight = getEventLogInsight(event.slug);
  const fields = getEventFields(event, insight);
  return buildEventLogDescription(
    event,
    [...getKeyFields(fields), ...fields.filter((field) => !field.isKey)],
    insight
  );
}

function checkDescription(text: string, id: number) {
  expect(text).toContain(String(id));
  expect(text).toMatch(/\.$/u);
  expect(text).not.toMatch(/…|\.{3}|Free DFIR reference|One link per line/iu);
  expect(text.split("(").length).toBe(text.split(")").length);
  expect(text.length, text).toBeGreaterThanOrEqual(100);
  expect(text.length, text).toBeLessThanOrEqual(158);
}

describe("Windows event log metadata", () => {
  it("uses complete, distinct descriptions for every event and shared ID", () => {
    const descriptions = events.map((event) => {
      const description = describeEvent(event);
      checkDescription(description, event.eventId);
      return description;
    });
    for (const [id, channels] of choosers) {
      const copy = buildEventLogChooserCopy(id, channels);
      checkDescription(copy.description, id);
      expect(copy.intro).toBe(copy.description);
      descriptions.push(copy.description);
    }
    expect(new Set(descriptions).size).toBe(descriptions.length);
    const withoutNumbers = descriptions.map((text) =>
      text.replaceAll(/\b\d+\b/gu, "#")
    );
    expect(new Set(withoutNumbers).size).toBe(descriptions.length);
  });

  it("keeps concise titles distinct across channels and intact in structured data", () => {
    const titles = events.map((event) => {
      const title = buildEventLogTitle(event);
      expect(title).toContain(eventMeaning(event));
      expect(title).toContain(`Event ID ${event.eventId}`);
      expect(title.length, title).toBeLessThanOrEqual(80);
      return title;
    });
    expect(new Set(titles).size).toBe(titles.length);
    const headline =
      "A complete forensic article headline that extends beyond the former hardcoded character limit and ends with the log name (Security)";
    const article = buildArticleJsonLd(
      {
        path: "/eventlogs/security/4624",
        noindex: false,
        imagePath: "/og.png",
      },
      {
        about: "Event log",
        description: "Test",
        headline,
        source: "source",
        keywords: [],
      }
    );
    expect(article.headline).toBe(headline);
  });

  it("distinguishes providers even when their messages use the same event number", () => {
    const shared = new Map(choosers);
    for (const id of [2039, 2086]) {
      const entries = shared.get(id) ?? [];
      expect(entries).toHaveLength(2);
      const { description } = buildEventLogChooserCopy(id, entries);
      for (const event of entries) {
        const provider = event.maps[0].provider;
        expect(description).toContain(provider);
        expect(describeEvent(event)).toContain(provider);
      }
    }
    expect(
      buildEventLogChooserCopy(1005, shared.get(1005) ?? []).description
    ).toMatch(/Antimalware scan failed.*Mobile device connected via MTP\)\.$/u);
  });

  it("separates scan failures, remediation failures and task action results", () => {
    expect(describeEvent(bySlug("windows-defender/1005"))).toContain("Scan ID");
    expect(describeEvent(bySlug("windows-defender/1008"))).toContain(
      "Detection ID"
    );
    expect(describeEvent(bySlug("taskscheduler/102"))).toContain("InstanceId");
    expect(describeEvent(bySlug("taskscheduler/201"))).toContain("ResultCode");
    expect(bySlug("security/5157").summary).not.toContain("allows");
    expect(eventMeaning(bySlug("security/4696"))).toContain("Primary token");
  });

  it("keeps mismatched XML available without importing another ID’s values", () => {
    const event = bySlug("security/4624");
    const map = {
      ...event.maps[0],
      sampleXml:
        '<Event><System><EventID Qualifiers="0">4625</EventID></System><EventData><Data Name="LogonType">9</Data><Data Name="TestField">unrelated</Data></EventData></Event>',
    };
    expect(mismatchedSampleId(event, map)).toBe(4625);
    const fields = getEventFields({ ...event, maps: [map] });
    expect(fields.some((field) => field.name === "TestField")).toBe(false);
    expect(fields.every((field) => field.sample === "")).toBe(true);
    expect(map.sampleXml).toContain("unrelated");
  });
});
