import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

import { getStaticPaths } from "../../pages/og/pages/[slug].png";
import { getEventLogEventsById, loadEventLogEvents } from "../eventlogs";
import { frameworks, targetHunts } from "../frameworks";
import { renderSectionCard } from "../og-card";
import { sectionMeta } from "../ogSections";
import {
  AI_FRAMEWORK_PATH,
  EVENTLOG_INDEX_PATH,
  eventLogPath,
} from "../routes";

describe("section social cards", () => {
  const pages = getStaticPaths();
  const cards = new Map(
    pages.map(({ props }) => [props.card.path, props.card])
  );

  it("skips section images during the fast build", ({ onTestFinished }) => {
    vi.stubEnv("SKIP_OG_IMAGES", "1");
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    expect(getStaticPaths()).toEqual([]);
  });

  it("uses a single matching image and alt text for each section", () => {
    expect(cards.size).toBe(pages.length);
    const slugs = new Set(pages.map(({ params }) => params.slug));
    expect(slugs.size).toBe(pages.length);
    for (const { params, props } of pages) {
      const { path, heading } = props.card;
      const meta = sectionMeta(path);
      expect(meta?.image).toBe(`/og/pages/${params.slug}.png`);
      expect(meta?.imageAlt).toContain(heading);
      expect(meta?.imageAlt).toContain("DFIRHub");
    }
  });

  it("covers shared IDs and leaves single-channel redirects alone", () => {
    for (const [id, events] of getEventLogEventsById()) {
      const path = eventLogPath(String(id));
      if (events.length === 1) {
        expect(sectionMeta(path)).toBeUndefined();
        continue;
      }
      expect(cards.get(path)).toMatchObject({
        source: "eventlogs",
        heading: `Event ID ${id}`,
        label: `${events.length} Windows event logs`,
      });
      const meta = sectionMeta(path);
      expect(meta?.image).toBe(`/og/pages/eventlogs-${id}.png`);
      for (const event of events) {
        expect(meta?.imageAlt).toContain(event.channelLabel);
        expect(sectionMeta(eventLogPath(event.slug))).toBeUndefined();
      }
    }
  });

  it("names the logs on the card and summarizes longer lists", () => {
    expect(cards.get("/eventlogs/21")?.caption).toBe(
      "Sysmon, Remote Desktop, and Symantec"
    );
    expect(cards.get("/eventlogs/4104")?.caption).toBe(
      "PowerShell and PowerShellCore"
    );
    expect(cards.get("/eventlogs/2")?.caption).toMatch(
      /^Sysmon, System, and \d+ more$/u
    );
  });

  it("distinguishes references from unique IDs and frameworks from hunts", () => {
    const events = loadEventLogEvents();
    const ids = new Set(events.map((event) => event.eventId));
    expect(cards.get(EVENTLOG_INDEX_PATH)?.caption).toBe(
      `${events.length} channel-specific references covering ${ids.size} unique IDs`
    );
    expect(cards.get(AI_FRAMEWORK_PATH)?.caption).toBe(
      `${frameworks.length} frameworks and ${targetHunts.length} target hunts`
    );
  });

  it("renders distinct 1200 by 630 PNGs for IDs with the same logs", async () => {
    const images = await Promise.all(
      ["/eventlogs/21", "/eventlogs/23"].map(async (path) => {
        const card = cards.get(path);
        if (!card) {
          throw new Error(`Missing social card for ${path}`);
        }
        const png = await renderSectionCard(card);
        expect(await sharp(png).metadata()).toMatchObject({
          format: "png",
          width: 1200,
          height: 630,
        });
        return png;
      })
    );
    expect(images[0].equals(images[1])).toBe(false);
  });
});
