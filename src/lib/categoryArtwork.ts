import { createSlug } from "./slug";

// Color and file share an identifier throughout the catalog and its detail pages.
const artwork = new Map([
  ["ai-tools", "registry"],
  ["antivirus", "converter"],
  ["apps", "artifacts"],
  ["browsers", "registry"],
  ["compound", "collections"],
  ["logs", "collections"],
  ["p2p", "catalog-rose"],
  ["windows", "eventlogs"],
  ["autoruns", "converter"],
  ["cloud-storage", "eventlogs"],
  ["devices", "eventlogs"],
  ["installed-software", "collections"],
  ["microsoft-exchange", "eventlogs"],
  ["microsoft-office", "artifacts"],
  ["network-shares", "converter"],
  ["program-execution", "converter"],
  ["services", "eventlogs"],
  ["system-info", "eventlogs"],
  ["threat-hunting", "catalog-rose"],
  ["user-accounts", "registry"],
  ["user-activity", "artifacts"],
  ["powershell", "eventlogs"],
  ["remote-access", "registry"],
  ["security", "collections"],
  ["sysmon", "registry"],
  ["system", "collections"],
  ["credentials", "collections"],
  ["history", "eventlogs"],
  ["image", "catalog-rose"],
  ["messaging", "converter"],
  ["network", "eventlogs"],
  ["notification", "collections"],
  ["recycle", "converter"],
  ["server", "eventlogs"],
  ["storage", "eventlogs"],
  ["task-list", "registry"],
  ["terminal", "eventlogs"],
  ["timeline", "registry"],
]);
const aliases = new Map([
  ["web-browsers", "browsers"],
  ["files-and-mounts", "storage"],
  ["runtime-and-images", "server"],
  ["docker-activity", "timeline"],
  ["podman-activity", "timeline"],
  ["container-networking", "network"],
  ["runtime-logs", "logs"],
  ["control-plane", "security"],
  ["workloads", "task-list"],
  ["node-logs", "logs"],
  ["logins-and-sessions", "remote-access"],
  ["logs-and-execution", "terminal"],
  ["accounts-and-access", "user-accounts"],
  ["persistence", "autoruns"],
  ["shell-activity", "history"],
  ["software-and-provisioning", "installed-software"],
  ["network-services", "network"],
  ["web-and-application-logs", "server"],
  ["database-logs", "storage"],
  ["processes-and-connections", "task-list"],
  ["security-logs", "security"],
  ["development-tools", "terminal"],
  ["files-and-browsing", "browsers"],
  ["third-party-applications", "apps"],
  ["volume-shadow-copies", "timeline"],
  ["event-logs", "logs"],
  ["windows-operational", "windows"],
  ["defender-and-policy", "antivirus"],
  ["application", "apps"],
  ["third-party", "installed-software"],
]);

function illustration(category: string) {
  const key = createSlug(category);
  return aliases.get(key) ?? key;
}
export function categoryImage(category: string) {
  const name = illustration(category);
  if (name === "ai-tools") {
    return "/categories/ai-tools.webp";
  }
  return artwork.has(name) ? `/categories/${name}.svg` : undefined;
}
export function categoryTint(category: string) {
  const token = artwork.get(illustration(category));
  return token === "catalog-rose"
    ? "light-dark(#c22d60, #ff809f)"
    : `var(--${token ?? "catalog-color"})`;
}

// Some references describe a task, a file or several products at once.
// A vendor logo would give the wrong impression for those targets.
const tasks: Record<string, string[]> = {
  credentials: [
    "npki",
    "developercloudcredentials",
    "vpnclients",
    "certutil",
    "signaturecatalog",
  ],
  "remote-access": ["opsbridgeagent", "trustconnect", "remoteadmin"],
  "threat-hunting": ["remcos", "networkscanner", "impacketsmbexec"],
  terminal: ["sshtunnelcommandartifacts"],
  "ai-tools": ["aicodingagents"],
  browsers: ["webbrowsers"],
  storage: [
    "browsercache",
    "filesystem",
    "sqlitedatabases",
    "virtualdisks",
    "j",
    "logfile",
    "mft",
    "mftmirr",
    "sds",
    "t",
    "memoryfiles",
    "windowsindexsearch",
  ],
  "network-shares": ["ftpclients", "activedirectorysysvol"],
  "program-execution": [
    "evidenceofexecution",
    "programexecution",
    "prefetch",
    "amcache",
    "appcompatpca",
    "sdb",
    "recentfilecache",
    "syscache",
  ],
  history: [
    "minitimelinecollection",
    "windowstimeline",
    "recentfolders",
    "xprestorepoints",
  ],
  timeline: ["fileexplorerreplacements", "jumplists", "lnkfilesandjumplists"],
  antivirus: ["antivirus", "windowsfirewall"],
  "cloud-storage": ["cloudstorage_all", "cloudstorage_metadata"],
  messaging: ["ircclients", "messagingclients", "usenet", "usenetclients"],
  "installed-software": [
    "packagemanagers",
    "appxpackages",
    "programdata",
    "registryhivesmsixapps",
  ],
  "task-list": [
    "kapetriage",
    "sans_triage",
    "scheduledtasks",
    "grouppolicy",
    "basiccollection",
  ],
  logs: [
    "combinedlogs",
    "sofelk",
    "applicationevents",
    "eventlogs",
    "eventtracelogs",
    "encapsulationlogging",
    "logfiles",
    "eventtranscriptdb",
    "wer",
  ],
  server: [
    "webservers",
    "servertriage",
    "windowsserverdnsanddhcp",
    "activedirectoryntds",
  ],
  p2p: ["torrentclients", "p2pclients", "torrents"],
  system: [
    "bcd",
    "boot",
    "drivers",
    "mof",
    "wbem",
    "windowsosupgradeartifacts",
    "windowssubsystemforandroid",
  ],
  sysmon: [
    "srum",
    "sum",
    "windowstelemetrydiagnosticslegacy",
    "windowspowerdiagnostics",
    "perflogs",
    "netclrusagelogs",
  ],
  services: [
    "capabilityaccessmanager",
    "registryhives",
    "registryhivessystem",
    "registryhivesother",
  ],
  "user-accounts": ["roamingprofile", "usersfolders", "registryhivesuser"],
  autoruns: ["startupfolders", "startupinfo"],
  network: ["hostsfile", "windowsnetwork", "bits"],
  image: ["bitmap", "iconcachedb", "thumbcache"],
  notification: ["windowsnotificationsdb", "pushnotification"],
  recycle: ["recyclebin", "recyclebin_datafiles", "recyclebin_infofiles"],
  devices: ["usbdetective", "usbdeviceslogs"],
};
const byTarget = new Map(
  Object.entries(tasks).flatMap(([name, slugs]) =>
    slugs.map((slug) => [slug, name] as const)
  )
);
export function artifactIllustration(slug: string) {
  const name = byTarget.get(slug);
  return name ? categoryImage(name) : undefined;
}
