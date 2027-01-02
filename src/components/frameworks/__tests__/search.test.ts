import { describe, expect, it } from "vitest";

import { findingQuery, indexFinding } from "../search";

const key = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;
const indicators = [key, "SystemUpdate", "REG_SZ"];
const entry = {
  kinds: "registry command persistence",
  scope: "target",
  platform: "windows",
  operation: "write",
  text: ["Registry", ...indicators],
};
const directory = indexFinding(entry);
const profile = indexFinding({
  kinds: entry.kinds,
  scope: "Target",
  text: [entry.kinds, ...indicators, "Check the writing process"],
});

describe("framework finding search", () => {
  it("matches primary and secondary categories only in the selected scope", () => {
    const worker = indexFinding({ ...entry, scope: "runtime" });
    const controller = indexFinding({ ...entry, scope: "Controller" });
    const items = [directory, profile, worker, controller];
    for (const category of ["registry", "command", "persistence"]) {
      const query = findingQuery("regkeys", { category, scope: "target" });
      expect(items.filter(query.matches)).toEqual([directory, profile]);
    }
    expect(
      items.filter(findingQuery("", { scope: "runtime" }).matches)
    ).toEqual([worker]);
    expect(findingQuery("", { category: "process" }).matches(profile)).toBe(
      false
    );
  });

  it("requires all terms across the finding and highlights each contributing indicator", () => {
    const query = findingQuery(String.raw`HKEY_CURRENT_USER\Software REG_SZ`);
    expect([directory, profile].every(query.matches)).toBe(true);
    expect(indicators.filter(query.hitsIndicator)).toEqual([key, "REG_SZ"]);
    expect(findingQuery(String.raw`HKCU:\Software`).hitsIndicator(key)).toBe(
      true
    );
    expect(findingQuery("SystemUpdate REG_DWORD").matches(directory)).toBe(
      false
    );
    expect(indicators.some(findingQuery("  ").hitsIndicator)).toBe(false);
  });

  it("keeps the profile's verification notes out of directory results", () => {
    const query = findingQuery("writing processes");
    expect([directory, profile].filter(query.matches)).toEqual([profile]);
  });

  it("treats read as read-only and includes mixed writes and deletes on the selected platform", () => {
    const actions = [
      "read",
      "write",
      "read and write",
      "delete",
      "write or delete",
    ];
    const matches = (operation: string, platform = "windows") => {
      const query = findingQuery("", {
        category: "registry",
        platform,
        operation,
      });
      return actions.filter((action) =>
        query.matches(indexFinding({ ...entry, operation: action }))
      );
    };
    expect(matches("read")).toEqual(["read"]);
    expect(matches("write")).toEqual([
      "write",
      "read and write",
      "write or delete",
    ]);
    expect(matches("delete")).toEqual(["delete", "write or delete"]);
    expect(matches("write", "linux")).toEqual([]);
  });
});
