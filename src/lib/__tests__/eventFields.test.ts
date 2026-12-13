import { describe, expect, it } from "vitest";

import { getEventFields } from "../eventFields";
import { getEventLogInsight } from "../eventLogInsights";
import { loadEventLogEvents } from "../eventlogs";
import { buildEventQueries } from "../eventQueries";

const events = loadEventLogEvents();
const findEvent = (slug: string) => {
  const event = events.find((candidate) => candidate.slug === slug);
  if (!event) {
    throw new Error(`Missing event ${slug}`);
  }
  return event;
};

describe("getEventFields", () => {
  it("reads EventData fields with their sample values", () => {
    const event = findEvent("security/4624");
    const fields = getEventFields(event, getEventLogInsight(event.slug));
    const logonType = fields.find((field) => field.name === "LogonType");
    expect(fields.length).toBeGreaterThan(20);
    expect(logonType).toMatchObject({ isKey: true, sample: "0" });
    expect(fields.find((field) => field.name === "KeyLength")?.isKey).toBe(
      false
    );
  });

  it("reads UserData fields", () => {
    const fields = getEventFields(
      findEvent("terminalservices-localsessionmanager/21")
    );
    expect(fields.map((field) => field.name)).toEqual([
      "User",
      "SessionID",
      "Address",
    ]);
  });

  it("keeps the script block ID separate from truncated script text", () => {
    const event = findEvent("powershellcore/4104");
    const fields = getEventFields(event, getEventLogInsight(event.slug));
    const id = fields.find((field) => field.name === "ScriptBlockId");
    const text = fields.find((field) => field.name === "ScriptBlockText");
    expect(id?.sample).toBeTruthy();
    expect(text?.sample).not.toContain("ScriptBlockId");
    expect(buildEventQueries(event, fields)[0].code).toContain(
      "ScriptBlockId = $data['ScriptBlockId']"
    );
  });

  it("decodes XML entities in sample values", () => {
    const samples = events.flatMap((event) =>
      getEventFields(event).map((field) => field.sample)
    );
    // Many maps escape the sample twice: USB device IDs must read "Disk&Ven_".
    expect(samples.some((sample) => /&(?:amp|lt|gt|quot);/u.test(sample))).toBe(
      false
    );
    expect(samples.some((sample) => sample.includes("Disk&Ven_"))).toBe(true);
  });
});

describe("buildEventQueries", () => {
  it("selects the key fields in the PowerShell query", () => {
    const event = findEvent("security/4624");
    const [live, file] = buildEventQueries(
      event,
      getEventFields(event, getEventLogInsight(event.slug))
    );
    expect(live.code).toContain(
      "Get-WinEvent -FilterHashtable @{ LogName = 'Security'; Id = 4624 }"
    );
    expect(live.code).toContain("LogonType = $data['LogonType']");
    expect(file.code).toContain(String.raw`Path = 'D:\Evidence\Security.evtx'`);
    expect(live.code.indexOf("LogonType")).toBeLessThan(
      live.code.indexOf("SubjectUserName") === -1
        ? Infinity
        : live.code.indexOf("SubjectUserName")
    );
  });

  it("reads UserData events through the first UserData child", () => {
    const event = findEvent("terminalservices-localsessionmanager/21");
    const [live] = buildEventQueries(event, getEventFields(event));
    expect(live.code).toContain("Event.UserData.FirstChild");
    expect(live.code).toContain("Address = $data.Address");
  });

  it("falls back to the message for events without named fields", () => {
    const event = findEvent("system/56");
    const [live] = buildEventQueries(event, getEventFields(event));
    expect(live.code).toContain("Format-List TimeCreated, Id, Message");
  });
});
