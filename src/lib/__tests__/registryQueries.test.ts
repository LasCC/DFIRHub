import { describe, expect, it } from "vitest";

import { loadRegistryArtifacts } from "../registry";
import {
  buildRegistryQueries,
  getHiveInfo,
  getRegeditPaths,
} from "../registryQueries";

const artifacts = loadRegistryArtifacts();
const findArtifact = (slug: string) => {
  const artifact = artifacts.find((candidate) => candidate.slug === slug);
  if (!artifact) {
    throw new Error(`Missing registry artifact ${slug}`);
  }
  return artifact;
};
const codeFor = (slug: string, label: string) =>
  buildRegistryQueries(findArtifact(slug)).find(
    (query) => query.label === label
  )?.code;

describe("buildRegistryQueries", () => {
  it("queries a user value live and in a collected NTUSER.DAT", () => {
    expect(codeFor("pinned-taskbar-items", "reg query on a live system")).toBe(
      String.raw`reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\TaskBand" /v "Favorites"`
    );
    expect(codeFor("pinned-taskbar-items", "PowerShell on a live system")).toBe(
      String.raw`Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\TaskBand' -Name 'Favorites'`
    );
    expect(codeFor("pinned-taskbar-items", "Collected hive file")).toBe(
      [
        String.raw`reg load HKLM\DFIR_NTUSER "D:\Evidence\NTUSER.DAT"`,
        String.raw`reg query "HKLM\DFIR_NTUSER\Software\Microsoft\Windows\CurrentVersion\Explorer\TaskBand" /v "Favorites"`,
        String.raw`reg unload HKLM\DFIR_NTUSER`,
      ].join("\n")
    );
  });

  it("uses CurrentControlSet live and ControlSet001 offline", () => {
    expect(codeFor("wdigest", "reg query on a live system")).toContain(
      String.raw`"HKLM\SYSTEM\CurrentControlSet\Control\SecurityProviders\WDigest"`
    );
    expect(codeFor("wdigest", "Collected hive file")).toContain(
      String.raw`"HKLM\DFIR_SYSTEM\ControlSet001\Control\SecurityProviders\WDigest"`
    );
  });

  it("reads RecentDocs itself before its subkeys in the default query", () => {
    const [query] = buildRegistryQueries(findArtifact("recentdocs"));
    expect(query.id).toBe("powershell");
    const path = String.raw`HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\RecentDocs`;
    expect(query.code).toBe(
      [
        `Get-ItemProperty -Path '${path}'`,
        `Get-ChildItem -LiteralPath '${path}' -Recurse | Get-ItemProperty -ErrorAction SilentlyContinue`,
      ].join("\n")
    );
  });

  it("reads each UserAssist Count key without recursing in PowerShell", () => {
    const [powerShell, live, collected] = buildRegistryQueries(
      findArtifact("userassist")
    );
    const key = String.raw`\Software\Microsoft\Windows\CurrentVersion\Explorer\UserAssist`;
    expect(powerShell.code).toBe(
      String.raw`Get-ItemProperty -Path 'HKCU:${key}\*\Count'`
    );
    expect(live.code).toBe(`reg query "HKCU${key}" /s`);
    expect(collected.code).toContain(
      String.raw`reg query "HKLM\DFIR_NTUSER${key}" /s`
    );
    expect(collected.code).toContain(
      String.raw`reg query "HKLM\DFIR_USER${key}" /s`
    );
  });

  it("recurses from matched wildcard keys when the source requests it", () => {
    expect(codeFor("stored-identities", "reg query on a live system")).toBe(
      String.raw`reg query "HKU\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities" /s`
    );
    const path = String.raw`Registry::HKEY_USERS\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities\*\*`;
    expect(codeFor("stored-identities", "PowerShell on a live system")).toBe(
      [
        `Get-ItemProperty -Path '${path}'`,
        `Get-Item -Path '${path}' | Get-ChildItem -Recurse | Get-ItemProperty -ErrorAction SilentlyContinue`,
      ].join("\n")
    );
  });

  it("reads hives that Windows does not mount only offline", () => {
    const userassist = buildRegistryQueries(findArtifact("userassist"));
    const offline = userassist.find(
      (query) => query.label === "Collected hive file"
    )?.code;
    expect(offline).toContain(
      String.raw`reg load HKLM\DFIR_USER "D:\Evidence\User.dat"`
    );
    expect(
      userassist.find((query) => query.label === "reg query on a live system")
        ?.code
    ).not.toContain("DFIR_USER");
    expect(getHiveInfo("SAM").liveRoot).toBeUndefined();
  });

  it("lists Regedit paths without wildcards", () => {
    expect(getRegeditPaths(findArtifact("stored-identities"))).toEqual([
      String.raw`HKEY_USERS\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities`,
    ]);
  });
});

describe("buildRegistryQueries grouping", () => {
  it("reads several values of one key with one command", () => {
    expect(
      codeFor("controlset-configuration", "reg query on a live system")
    ).toBe(String.raw`reg query "HKLM\SYSTEM\Select"`);
    expect(
      codeFor("controlset-configuration", "PowerShell on a live system")
    ).toBe(
      String.raw`Get-ItemProperty -Path 'HKLM:\SYSTEM\Select' -Name 'Current', 'Default', 'Failed', 'LastKnownGood'`
    );
  });
});
