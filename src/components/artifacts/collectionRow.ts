import { getCollectionMembers, referenceName } from "../../lib/kapefiles";
import type { KapeTarget } from "../../lib/kapefiles";
import { targetRow } from "./targetRow";

const scopes: Record<string, [topic: string, examples: string]> = {
  basiccollection: ["Windows essentials", "Event logs, registry hives, $MFT"],
  kapetriage: ["Workstation triage", "Browsers, antivirus, remote access"],
  sans_triage: [
    "Extended triage",
    "Chat apps, firewall logs, PowerShell transcripts",
  ],
  evidenceofexecution: ["Program execution", "Prefetch, Amcache, AppCompatPCA"],
  remoteadmin: ["Remote access", "RDP, AnyDesk, TeamViewer"],
  aicodingagents: ["AI coding tools", "Claude Code, Codex, Cursor"],
  antivirus: ["Endpoint protection", "Windows Defender, CrowdStrike, Sophos"],
  cloudstorage_all: [
    "Cloud files",
    "Local copies of synced files and their metadata",
  ],
  cloudstorage_metadata: [
    "Cloud metadata",
    "Box, Dropbox, Google Drive, OneDrive",
  ],
  cloudstorage_onedriveexplorer: [
    "OneDrive analysis",
    "Sync metadata, user registry hives, Recycle Bin",
  ],
  combinedlogs: [
    "Windows logs",
    "Events, traces, firewall logs, PowerShell history",
  ],
  exchange: ["Exchange Server", "Client access, mail transport and setup logs"],
  fileexplorerreplacements: [
    "File managers",
    "Directory Opus, Double Commander, FreeCommander",
  ],
  filesystem: ["NTFS metadata", "$MFT, $LogFile, USN journal"],
  ftpclients: ["File transfers", "FileZilla, WinSCP, Robo-FTP"],
  ircclients: ["IRC chat", "HexChat, IceChat, mIRC"],
  logmein: ["LogMeIn activity", "LogMeIn logs and Windows application events"],
  messagingclients: ["Messaging apps", "Teams, Slack, Signal, Telegram"],
  minitimelinecollection: [
    "Windows timeline sources",
    "$MFT, registry hives, event logs",
  ],
  networkscanner: [
    "Network scanning",
    "Advanced IP Scanner, Advanced Port Scanner, NetScan",
  ],
  p2pclients: ["Peer-to-peer activity", "eMule, Soulseek, Shareaza"],
  packagemanagers: ["Package managers", "Chocolatey logs"],
  programexecution: [
    "Extended execution history",
    "Prefetch, PowerShell history, Jump Lists, crash reports",
  ],
  recyclebin: ["Deleted files", "Recycle Bin contents and original paths"],
  registryhives: ["Registry hives", "System, user and MSIX app hives"],
  screenconnect: [
    "ScreenConnect activity",
    "Session database, user settings, application events",
  ],
  servertriage: ["Server triage", "Web, database, mail and SSH logs"],
  sofelk: [
    "SOF-ELK timeline",
    "Windows events, execution traces, file metadata",
  ],
  sophos: ["Sophos activity", "Sophos logs and Windows application events"],
  sqlitedatabases: [
    "SQLite databases",
    "Chrome, Firefox, OneNote, Windows notifications",
  ],
  symantec_av_logs: [
    "Symantec protection",
    "Endpoint Protection logs and quarantine files",
  ],
  torrentclients: ["Torrent activity", "BitTorrent, qBittorrent, uTorrent"],
  usbdetective: [
    "USB device history",
    "Device logs, registry hives, shortcuts",
  ],
  usenetclients: ["Usenet activity", "Newsbin Pro, NewsLeecher, NZBGet"],
  vmware: ["VMware machines", "VM inventory, memory files, virtual disks"],
  virtualbox: [
    "VirtualBox machines",
    "Configuration, logs, memory files, virtual disks",
  ],
  vnclogs: ["VNC connections", "RealVNC and TightVNC logs"],
  vpnclients: ["VPN connections", "OpenVPN, Proton VPN, FortiClient"],
  webbrowsers: ["Web browsing", "Chrome, Firefox, Edge, Brave"],
  webservers: ["Web server logs", "Apache, IIS, NGINX, SQL Server"],
  wsl: ["Windows Subsystem for Linux", "Debian, Ubuntu, Kali, openSUSE"],
};

export function collectionTopic(target: KapeTarget): string | undefined {
  return scopes[target.slug]?.[0];
}

export function collectionRow(target: KapeTarget) {
  const [topic, examples] = scopes[target.slug] ?? [
    target.name,
    target.description,
  ];
  const search = [
    target.kapeName,
    topic,
    examples,
    ...target.referencedTargets.map(referenceName),
    ...getCollectionMembers(target).map(({ name }) => name),
  ]
    .join(" ")
    .toLowerCase();
  return { ...targetRow(target), topic, examples, search };
}
