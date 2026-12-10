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

  it("cuts wildcard paths for reg query and keeps them for PowerShell", () => {
    expect(codeFor("stored-identities", "reg query on a live system")).toBe(
      String.raw`reg query "HKU\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities" /s`
    );
    expect(codeFor("stored-identities", "PowerShell on a live system")).toBe(
      String.raw`Get-ChildItem -Path 'Registry::HKEY_USERS\.DEFAULT\Software\Microsoft\IdentityCRL\StoredIdentities\*\*' -Recurse | Get-ItemProperty -ErrorAction SilentlyContinue`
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
