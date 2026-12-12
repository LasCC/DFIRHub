export const SYSTEM_HIVE_TARGET = "registryhivessystem";
const USER_HIVE_TARGET = "registryhivesuser";

interface RegistryHiveInfo {
  hive: string;
  target?: string;
  /** Where the hive file is on disk. */
  file: string;
  fileName: string;
  /** reg.exe root on a live system. Absent when Windows does not mount it. */
  liveRoot?: string;
  /** Root as Regedit shows it in the address bar. */
  regeditRoot?: string;
  note?: string;
}

const SYSTEM_ONLY_NOTE =
  "Only the SYSTEM account can read this hive on a live system. Read a copy offline.";

const HIVES: Record<string, Omit<RegistryHiveInfo, "hive" | "fileName">> = {
  DEFAULT: {
    target: SYSTEM_HIVE_TARGET,
    file: String.raw`C:\Windows\System32\config\DEFAULT`,
    liveRoot: String.raw`HKU\.DEFAULT`,
    regeditRoot: String.raw`HKEY_USERS\.DEFAULT`,
  },
  NTUSER: {
    target: USER_HIVE_TARGET,
    file: String.raw`C:\Users\<user>\NTUSER.DAT`,
    liveRoot: "HKCU",
    regeditRoot: "HKEY_CURRENT_USER",
  },
  SAM: {
    target: SYSTEM_HIVE_TARGET,
    file: String.raw`C:\Windows\System32\config\SAM`,
    note: SYSTEM_ONLY_NOTE,
  },
  SECURITY: {
    target: SYSTEM_HIVE_TARGET,
    file: String.raw`C:\Windows\System32\config\SECURITY`,
    note: SYSTEM_ONLY_NOTE,
  },
  SOFTWARE: {
    target: SYSTEM_HIVE_TARGET,
    file: String.raw`C:\Windows\System32\config\SOFTWARE`,
    liveRoot: String.raw`HKLM\SOFTWARE`,
    regeditRoot: String.raw`HKEY_LOCAL_MACHINE\SOFTWARE`,
  },
  SYSTEM: {
    target: SYSTEM_HIVE_TARGET,
    file: String.raw`C:\Windows\System32\config\SYSTEM`,
    liveRoot: String.raw`HKLM\SYSTEM`,
    regeditRoot: String.raw`HKEY_LOCAL_MACHINE\SYSTEM`,
  },
  User: {
    file: String.raw`C:\Users\<user>\AppData\Local\Packages\<app>\SystemAppData\Helium\User.dat`,
    note: "Each Microsoft Store app has its own User.dat. Windows loads it only while the app runs, so read a copy offline.",
  },
  UsrClass: {
    target: USER_HIVE_TARGET,
    file: String.raw`C:\Users\<user>\AppData\Local\Microsoft\Windows\UsrClass.dat`,
    liveRoot: String.raw`HKCU\Software\Classes`,
    regeditRoot: String.raw`HKEY_CURRENT_USER\Software\Classes`,
  },
};

export function getHiveInfo(hive: string): RegistryHiveInfo {
  const info = HIVES[hive] ?? { file: hive };
  return { fileName: info.file.split("\\").at(-1) ?? hive, hive, ...info };
}

const hiveNames = new Map(
  Object.keys(HIVES).map((name) => [name.toUpperCase(), name])
);

export function normalizeHive(hive: string): string {
  return hiveNames.get(hive.toUpperCase()) ?? hive;
}

export function hivesForTarget(target: string): string[] {
  return Object.keys(HIVES).filter((hive) => HIVES[hive].target === target);
}
