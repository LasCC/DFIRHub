import { describe, expect, it } from "vitest";

import { describeEventField } from "../eventFieldGlossary";

describe("describeEventField", () => {
  it("prefers the channel override over the generic entry", () => {
    const sysmon = describeEventField("ProcessId", "sysmon");
    const security = describeEventField("ProcessId", "security");

    expect(sysmon?.meaning).toMatch(/decimal/u);
    expect(security?.meaning).toMatch(/hex/u);
    expect(sysmon?.meaning).not.toBe(security?.meaning);
  });

  it("falls back to a case-insensitive match", () => {
    expect(describeEventField("processid", "sysmon")).toBe(
      describeEventField("ProcessId", "sysmon")
    );
    expect(describeEventField("LOGONTYPE", "security")).toBe(
      describeEventField("LogonType", "security")
    );
  });

  it("uses the generic entry for a channel without overrides", () => {
    expect(describeEventField("LogonType", "no-such-channel")).toBeDefined();
  });

  it("returns undefined for an unknown field", () => {
    expect(describeEventField("NoSuchField", "security")).toBeUndefined();
    expect(describeEventField("constructor", "sysmon")).toBeUndefined();
  });

  it("describes LogonType 10 as RDP", () => {
    const logonType = describeEventField("LogonType", "security");
    const rdp = logonType?.values?.find(([code]) => code === "10");

    expect(rdp?.[1]).toMatch(/RDP/u);
  });
});
