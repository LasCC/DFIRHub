interface RegistryInsight {
  answer: string;
  check: string[];
  attackerUse?: string;
  caveats?: string;
  related: string[];
  relatedEvents?: { title: string; slugs: string[] };
}

const INSIGHTS: Record<string, RegistryInsight> = {
  "4k-video-downloader": {
    answer:
      "These values show that a user installed and ran 4K Video Downloader, and they point to the database that lists the downloaded media.",
    caveats:
      "The values are in NTUSER.DAT, so they show activity for that one user profile only.",
    check: [
      "runCount: the number of times the application started for this user.",
      "lastVersion: the last installed version of the application.",
      "dayDownloadDate and dayDownloadCount: the date and count values the application keeps for its daily download counter.",
      "downloadedItemsDb: the path to the SQLite database of downloaded items. Collect and examine this file for the URLs and file names.",
    ],
    related: [
      "userassist",
      "background-activity-moderator-bam",
      "add-remove-programs-entries",
    ],
  },
  "7-zip": {
    answer:
      "ArcHistory lists archive files that a user created or updated with 7-Zip. It can show data staging before exfiltration.",
    attackerUse:
      "Attackers compress collected data before they exfiltrate it (MITRE T1560.001, Archive via Utility).",
    caveats:
      "The list shows archive paths only. It does not show which files went into each archive. It does not record use of the 7z.exe command line tool.",
    check: [
      "ArcHistory: REG_BINARY data that holds a list of UTF-16 paths separated by null characters. The first entry is the most recent.",
      "Look for archives in unusual folders such as C:\\ProgramData, C:\\PerfLogs, temp folders or the root of a drive.",
      "Key LastWriteTime: the approximate time of the most recent entry.",
      "Check that the listed archives still exist on disk. Missing archives can mean that they were moved or deleted after use.",
    ],
    related: [
      "winrar",
      "opensavemru",
      "recentdocs",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  "add-remove-programs-entries": {
    answer:
      "The Uninstall key lists software that is installed on the system, as shown in Programs and Features. It shows what was installed, by which publisher, and often when.",
    attackerUse:
      "Look for remote access tools such as AnyDesk, ScreenConnect or Atera that attackers install for access (MITRE T1219).",
    caveats:
      "Installation does not prove execution. Portable tools do not appear here. Entries are removed when the program is uninstalled.",
    check: [
      "Subkeys: each subkey is one installed program, named by product code or program name.",
      "DisplayName, DisplayVersion, Publisher, InstallLocation and InstallDate: InstallDate is a YYYYMMDD string when the installer writes it.",
      "UninstallString: the command that removes the program.",
      "SOFTWARE entries apply to all users. NTUSER entries are programs installed for one user only.",
    ],
    related: [
      "products",
      "app-paths",
      "windows-app-list",
      "signal",
      "background-activity-moderator-bam",
      "userassist",
    ],
  },
  "adobe-crecentfiles": {
    answer:
      "cRecentFiles lists the PDF files that a user opened in Adobe Acrobat or Adobe Reader. It shows file paths, including files on removable and network drives.",
    caveats:
      "The list is per user and has a fixed length, so older entries drop off. The user can clear the list in the application.",
    check: [
      "Path: Software\\Adobe\\<product>\\<version>\\AVGeneral\\cRecentFiles\\cN. The c1 subkey is the most recent file.",
      "tDIText: the full path of the PDF file.",
      "tFileName, uFileSize and uPageCount: the file name, size and page count of the document, when present.",
      "sDate: the date of the last open, in PDF date format (D:YYYYMMDDHHmmSS with a time zone offset).",
      "Subkey LastWriteTime: an approximate time when the entry was last updated.",
    ],
    related: [
      "adobe-crecentfolders",
      "recentdocs",
      "opensavemru",
      "lastvisitedpidlmru",
      "mountpoints2",
    ],
  },
  "adobe-crecentfolders": {
    answer:
      "cRecentFolders lists the folders from which a user opened PDF files in Adobe Acrobat or Adobe Reader.",
    caveats:
      "The list shows folders only. Use cRecentFiles for the file names.",
    check: [
      "tDIText: the full path of the folder.",
      "Subkeys are numbered cN. Lower numbers are more recent.",
      "Subkey LastWriteTime: an approximate time when the entry was last updated.",
    ],
    related: [
      "adobe-crecentfiles",
      "recentdocs",
      "lastvisitedpidlmru",
      "opensavemru",
    ],
  },
  "advanced-ip-scanner": {
    answer:
      "This key shows that Advanced IP Scanner ran under a user account. Ransomware operators often use this tool to find hosts on the network.",
    attackerUse:
      "Attackers use network scanners to find hosts and open ports after initial access (MITRE T1046, Network Service Discovery).",
    caveats:
      "The portable version also writes this key, so the key can be present without an installed program.",
    check: [
      "Software\\Famatech\\advanced_ip_scanner in NTUSER: the tool ran in that user's profile. Read all values for scanned IP ranges and settings.",
      "The same key in the DEFAULT hive: the tool ran as the LocalSystem account, for example through a remote execution tool.",
      "Key LastWriteTime: the approximate time the tool last saved its settings.",
    ],
    related: [
      "advanced-port-scanner",
      "angry-ip-scanner",
      "userassist",
      "background-activity-moderator-bam",
      "appcompatcache",
    ],
  },
  "advanced-port-scanner": {
    answer:
      "This key shows that Advanced Port Scanner ran under a user account. Attackers use this tool to find open ports and services on the network.",
    attackerUse:
      "Port scanning after initial access is network discovery (MITRE T1046, Network Service Discovery).",
    check: [
      "Software\\Famatech\\advanced_port_scanner in NTUSER: the tool ran in that user's profile. Read all values for scanned ranges and settings.",
      "The same key in the DEFAULT hive: the tool ran as the LocalSystem account.",
      "Key LastWriteTime: the approximate time the tool last saved its settings.",
    ],
    related: [
      "advanced-ip-scanner",
      "angry-ip-scanner",
      "userassist",
      "background-activity-moderator-bam",
      "appcompatcache",
    ],
  },
  "angry-ip-scanner": {
    answer:
      "This key holds the saved preferences of Angry IP Scanner (version 3 and later). It shows that the scanner ran under the user account and can show the last scanned ranges.",
    attackerUse:
      "Attackers use network scanners to find hosts and open ports (MITRE T1046, Network Service Discovery).",
    check: [
      "Software\\JavaSoft\\Prefs\\ipscan: Angry IP Scanner is a Java application and stores its settings in the Java Preferences store.",
      'Java Preferences escape value names. A forward slash comes before each uppercase letter, so "/Last/Used" means "LastUsed".',
      "The same key in the DEFAULT hive: the tool ran as the LocalSystem account.",
      "Key LastWriteTime: the approximate time the tool last saved its preferences.",
    ],
    related: [
      "angry-ip-scanner-legacy",
      "advanced-ip-scanner",
      "advanced-port-scanner",
      "userassist",
      "appcompatcache",
    ],
  },
  "angry-ip-scanner-legacy": {
    answer:
      "This key holds the settings of older Angry IP Scanner versions. It shows that the scanner ran under the user account.",
    attackerUse:
      "Attackers use network scanners to find hosts and open ports (MITRE T1046, Network Service Discovery).",
    check: [
      "Software\\Angryziber\\ipscan in NTUSER: the tool ran in that user's profile. Read all values for scanned ranges and settings.",
      "The same key in the DEFAULT hive: the tool ran as the LocalSystem account.",
      "Key LastWriteTime: the approximate time the tool last saved its settings.",
    ],
    related: [
      "angry-ip-scanner",
      "advanced-ip-scanner",
      "advanced-port-scanner",
      "userassist",
    ],
  },
  anydesk: {
    answer:
      "The AnyDesk service key shows that AnyDesk was installed as a service, which permits unattended remote access to the system.",
    attackerUse:
      "Attackers install AnyDesk to keep remote access to compromised hosts. A remote access service on a server or workstation with no business need is a common sign of hands-on-keyboard intrusion (MITRE T1219, Remote Access Software).",
    caveats:
      "The service key does not record connections. AnyDesk can also run without installation, and then no service key exists.",
    check: [
      "ImagePath: the path of the AnyDesk executable. An unusual path, such as a user or temp folder, needs review.",
      "Start: the start type. 2 means the service starts automatically at boot.",
      "Key LastWriteTime: the approximate time of the service install or last change.",
      "Correlate with System event 7045 (service installed) and the AnyDesk logs in C:\\ProgramData\\AnyDesk, such as ad_svc.trace and connection_trace.txt, for remote connection details.",
    ],
    related: [
      "services",
      "teamviewer",
      "splashtop",
      "connectwise-screenconnect",
      "atera",
    ],
  },
  "app-paths": {
    answer:
      "App Paths maps an executable name to its full path so that Windows can start it from Run or the command line. It shows programs that are installed on the system.",
    caveats:
      "An entry shows installation, not execution. Uninstalled programs can leave entries.",
    check: [
      "Subkeys: each subkey is an executable name, such as program.exe.",
      "(Default): the full path to the executable.",
      "Path: extra folders added to the PATH when the program starts.",
      "Subkey LastWriteTime: approximate time the program registered the entry.",
    ],
    related: ["add-remove-programs-entries", "products", "file-extensions"],
  },
  appcompatcache: {
    answer:
      "AppCompatCache (ShimCache) shows executable files that Windows saw on the system, with their full path and file modification time. It can show that a file existed at a path, even after the file was deleted.",
    attackerUse:
      "Malware and attacker tools often appear in ShimCache after the files are deleted from disk. A changed modification time compared with the file on disk can show timestomping (T1070.006).",
    caveats:
      "Windows writes the cache to the registry only at shutdown or reboot, so recent entries can exist only in memory. On Windows 10 and 11, an entry does not prove that the program ran.",
    check: [
      "Path: the full path of the executable. Look for tools in user-writable folders, such as Temp, ProgramData and Users\\Public.",
      "Last modified time: the file's $STANDARD_INFORMATION modification time. It is not the execution time.",
      "Cache entry position: the newest entries are at the top of the list. Use the order to find the sequence in which files were added.",
      "Execution flag: Windows 7 and Windows 2008 R2 entries have an insert flag that can indicate execution. Windows 10 and 11 entries do not have a reliable execution flag.",
    ],
    related: [
      "background-activity-moderator-bam",
      "userassist",
      "muicache-vista",
      "prefetch-status",
      "appcompatflags",
    ],
  },
  appcompatflags: {
    answer:
      "AppCompatFlags shows programs that a user set to run in compatibility mode or with administrator rights. On Windows 7 to 10, the Compatibility Assistant subkey can also list programs that the user ran.",
    attackerUse:
      "A RUNASADMIN layer on an unusual program can show that the user forced it to run with high privileges.",
    caveats:
      "Entries in the Store subkey show that the program was launched in the user session, but they do not store a reliable time for each run.",
    check: [
      "Layers subkey: the value name is the full path of the program. The data is the compatibility setting, for example RUNASADMIN or WIN7RTM.",
      "Compatibility Assistant\\Store subkey: the value names are full paths of executables that the Program Compatibility Assistant monitored for this user.",
      "This key is in NTUSER.DAT, so each entry belongs to one user.",
    ],
    related: [
      "appcompatcache",
      "userassist",
      "muicache-vista",
      "background-activity-moderator-bam",
    ],
  },
  "application-event-log-providers": {
    answer:
      "This key shows which event providers write to the Application event log at boot. A disabled provider means that its events are not recorded.",
    attackerUse:
      "Attackers disable providers to stop events from being written, without clearing the log (MITRE T1562.002).",
    caveats:
      "The batch file reads ControlSet001 only. Check the current control set if it differs.",
    check: [
      "Provider {GUID} subkeys: each subkey is one provider for the Application log autologger.",
      "Enabled: 1 means the provider is enabled. 0 means it is disabled.",
      "Subkey LastWriteTime: approximate time the provider setting last changed.",
    ],
    related: [
      "system-event-log-providers",
      "event-logs-logging-status",
      "windows-defender",
    ],
    relatedEvents: {
      title: "Application log example",
      slugs: ["application/33205"],
    },
  },
  applicationassociationtoasts: {
    answer:
      "This key records the file types and protocols that a user was asked to associate with a program. It shows programs that registered as handlers for that user.",
    caveats:
      "An entry shows that a program registered as a handler. It does not prove that the user opened a file with it.",
    check: [
      "Values: each value name is a file extension or protocol joined with a program ID, such as .pdf_AcroExch.Document.",
      "Key LastWriteTime: the last time an association was added for this user.",
      "This key is per user, in NTUSER.DAT.",
    ],
    related: [
      "file-extensions",
      "add-remove-programs-entries",
      "windows-app-list",
    ],
  },
  ares: {
    answer:
      "This key shows that the Ares peer-to-peer file sharing client was installed on the system.",
    caveats:
      "An install key proves that the application was present. It does not prove that a user downloaded or shared specific files.",
    check: [
      "Ares key: read the values for the install path and application settings.",
      "Key LastWriteTime: the approximate time the application last wrote its settings.",
      "Also check the user's NTUSER.DAT for a Software\\Ares key, which can hold user activity such as search history.",
    ],
    related: ["soulseek", "add-remove-programs-entries", "userassist"],
  },
  atera: {
    answer:
      "The AteraAgent service key shows that the Atera remote monitoring and management (RMM) agent was installed on the system.",
    attackerUse:
      "Attackers install Atera agents, often with free trial accounts, to keep remote access. A remote access service on a server or workstation with no business need is a common sign of hands-on-keyboard intrusion (MITRE T1219, Remote Access Software).",
    caveats:
      "The service key does not record remote sessions or commands. Confirm with the organization whether it uses Atera.",
    check: [
      "ImagePath: the path of the agent executable.",
      "Start: the start type. 2 means the service starts automatically at boot.",
      "Key LastWriteTime: the approximate time of the service install or last change.",
      "Correlate with System event 7045 (service installed) and the MSI install records in the Application event log.",
    ],
    related: [
      "services",
      "anydesk",
      "splashtop",
      "connectwise-screenconnect",
      "logmein",
    ],
  },
  "background-activity-moderator-bam": {
    answer:
      "BAM records the last execution time of programs for each user SID. It ties a program run to a user account and gives a time for it.",
    attackerUse:
      "BAM can show attacker tools that ran under a specific account, including tools that were deleted later.",
    caveats:
      "BAM exists from Windows 10 version 1709. It keeps only the last execution time, and Windows can remove old entries at boot. It does not record every program, and it can miss programs run from removable or network locations.",
    check: [
      "UserSettings\\<SID> subkeys: one subkey per user. Resolve the SID to an account name with the SAM or ProfileList.",
      "Value names: the full program path in device form, for example \\Device\\HarddiskVolume3\\Windows\\System32\\cmd.exe. Map the volume number to a drive letter.",
      "Value data: the first 8 bytes are a FILETIME (UTC) of the last execution.",
      "Values such as Version and SequenceNumber are not program entries.",
    ],
    related: [
      "desktop-activity-moderator-dam",
      "appcompatcache",
      "userassist",
      "user-accounts-sam",
    ],
  },
  "bluetooth-devices": {
    answer:
      "This key lists Bluetooth devices that were paired with the computer. It can show that a phone or other device was connected to the system.",
    attackerUse: "A paired phone can be a path to move files off the system.",
    caveats:
      "Pairing does not prove that files were transferred. When a user removes a device, its subkey is deleted.",
    check: [
      "Devices\\<subkey>: each subkey name is the Bluetooth MAC address of a paired device.",
      "Name: a binary value that holds the device name as text.",
      "Subkey LastWriteTime: approximate time the pairing was created or updated.",
    ],
    related: ["usb", "windows-portable-devices", "device-classes"],
  },
  "built-in-user-accounts-sam": {
    answer:
      "This key lists the built-in local groups, such as Administrators and Remote Desktop Users, and their members. It shows which accounts have local admin or remote logon rights.",
    attackerUse:
      "Attackers add accounts to local Administrators or Remote Desktop Users to keep access (MITRE T1098, Account Manipulation).",
    caveats:
      "Domain group membership is not stored here. Members from a domain appear as SIDs only.",
    check: [
      "Aliases subkeys: one subkey per group, named by its RID in hex. 00000220 is Administrators (RID 544) and 0000022B is Remote Desktop Users (RID 555).",
      "C value in each group subkey: binary data with the group name, description and member SIDs.",
      "Compare member SIDs with user-accounts-sam to find the account names.",
    ],
    related: ["user-accounts-sam", "specialaccounts", "user-accounts-software"],
  },
  ccleaner: {
    answer:
      "This key shows that a user installed or ran CCleaner, and it holds the CCleaner settings. Its presence can explain missing browser history, recent file lists and temp files.",
    attackerUse:
      "Users and attackers run cleaning tools to remove traces of activity (MITRE T1070.004, File Deletion).",
    caveats:
      "The settings show what CCleaner can clean. They do not prove that a cleaning run occurred or when. Use execution artifacts such as Prefetch, UserAssist and BAM to find run times.",
    check: [
      "Software\\Piriform\\CCleaner values: the settings that select which items CCleaner cleans, such as browser data, recent documents and the Recycle Bin.",
      "Key LastWriteTime: the approximate time CCleaner last saved its settings, often at the end of a run.",
      "Look for gaps in other artifacts, such as RecentDocs, TypedPaths and browser history, that match the cleaning settings.",
    ],
    related: [
      "ccleaner-browser",
      "eraser",
      "file-shredder",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  "ccleaner-browser": {
    answer:
      "This key shows that CCleaner Browser was installed on the system. It is a lead to look for browser history in its profile and for cleanup activity.",
    caveats: "It proves the install, not use of the browser.",
    check: [
      "WOW6432Node\\Piriform\\Browser: the subkeys and values that the installer and updater wrote.",
      "Key LastWriteTime: the last time the installer or updater changed the key.",
    ],
    related: ["ccleaner", "google-chrome", "microsoft-edge"],
  },
  cidsizemru: {
    answer:
      "CIDSizeMRU lists programs in which the user opened an Open or Save As dialog. It shows that the user ran those programs.",
    caveats:
      "The key stores the executable name only, not the full path. It records only programs that used the common file dialog.",
    check: [
      "Numbered values: each value holds binary data that starts with the executable name in Unicode.",
      "MRUListEx: a list of the value numbers in order of use. The first number is the most recent program.",
      "LastWriteTime of the key: the approximate time when the most recent program in MRUListEx used the dialog.",
    ],
    related: [
      "opensavepidlmru",
      "lastvisitedpidlmru",
      "userassist",
      "firstfolder",
    ],
  },
  citrix: {
    answer:
      "This key holds Citrix policy settings that are applied to the system. It shows that Citrix software was present and managed by policy.",
    caveats:
      "The exact content depends on the Citrix product and version. Use the Citrix logs and the Windows logon events to find user sessions.",
    check: [
      "Policies\\Citrix\\*\\Evidence: read the subkeys and values for the policy data that Citrix wrote.",
      "Key LastWriteTime: the approximate time the policy was last applied or changed.",
    ],
    related: ["run-group-policy", "services"],
  },
  "clear-page-file-at-shutdown-status": {
    answer:
      "This value shows whether Windows clears the page file at shutdown. It tells you if pagefile.sys can still hold memory data after a shutdown.",
    attackerUse:
      "A user or attacker can enable this setting to remove memory remnants from the page file (anti-forensics).",
    caveats:
      "Windows does not clear the page file after a crash or a power loss. The value does not affect hibernation files.",
    check: [
      "ClearPageFileAtShutdown: 0 = disabled (default), 1 = enabled. When it is 1, Windows writes over the page file during a normal shutdown.",
      "Path: the value is under Control\\Session Manager\\Memory Management. Read it in the ControlSet that Select\\Current names.",
    ],
    related: [
      "virtual-memory-pagefile-encryption-status",
      "controlset-configuration",
    ],
  },
  "clipboard-history-status": {
    answer:
      "These values show whether clipboard history and clipboard sync across devices are on. They tell you if clipboard data can exist outside the current clipboard.",
    caveats:
      "These values show the setting only. They do not contain clipboard data.",
    check: [
      "EnableClipboardHistory: 0 = disabled, 1 = enabled. When it is enabled, Windows keeps a list of items copied to the clipboard.",
      "AllowCrossDeviceClipboard: 0 = disabled, 1 = enabled. When it is enabled, the clipboard can sync to other devices through the Microsoft account.",
    ],
    related: ["windows-10-timeline-status"],
  },
  "cloud-related-folders": {
    answer:
      "These Storage Sense entries can show cloud storage folders that exist now or existed in the past on the system.",
    caveats:
      "Public research on this key is limited. Treat it as a lead and confirm the folder use with other artifacts.",
    check: [
      "Suggestions subkeys: read the folder paths and names under each SuggestedFolders entry.",
      "Key LastWriteTime: the last time Windows updated the suggestion entry.",
    ],
    related: ["onedrive", "dropbox", "user-shell-folders"],
  },
  "connections-made-by-ms-office": {
    answer:
      "This key lists web servers that Microsoft Office connected to for this user. It can show the remote server that a malicious document contacted, as in CVE-2022-30190 (Follina).",
    attackerUse:
      "Malicious documents load remote templates or HTML from attacker servers (MITRE T1221, Template Injection).",
    caveats:
      "The key shows that Office contacted the server. It does not prove that a payload ran.",
    check: [
      "Server Cache subkeys: one subkey per server URL that Office contacted, for example to open a remote template or web file.",
      "Subkey LastWriteTime: approximate time of the connection to that server.",
    ],
    related: [
      "microsoft-office-mru",
      "microsoft-office-trusted-documents",
      "recentdocs",
      "typedurls",
    ],
  },
  "connectwise-screenconnect": {
    answer:
      "The ScreenConnect Client service key shows that a ConnectWise ScreenConnect agent was installed. Its command line shows which ScreenConnect server the agent connects to.",
    attackerUse:
      "Attackers install ScreenConnect clients that connect to their own servers to keep remote access. A remote access service on a server or workstation with no business need is a common sign of hands-on-keyboard intrusion (MITRE T1219, Remote Access Software).",
    caveats:
      "The service key does not record sessions. Look in the Application event log and the ScreenConnect client folders for session details.",
    check: [
      'Service key name: "ScreenConnect Client (<id>)". The ID is different for each ScreenConnect instance.',
      "DisplayName: the name of the service as Windows shows it.",
      "ImagePath: the client command line. Its parameters include the relay host (h=) and port (p=) of the ScreenConnect server. Check whether this server belongs to the organization.",
      "Key LastWriteTime: the approximate time of the service install or last change.",
    ],
    related: ["services", "anydesk", "atera", "splashtop", "teamviewer"],
  },
  "consentstore-global": {
    answer:
      "The system-wide ConsentStore shows which apps had access to privacy resources such as the camera, microphone and location. It records when an app last started and stopped using each resource.",
    attackerUse:
      "A remote access tool or unknown executable under webcam or microphone NonPackaged can show audio or video capture (T1123, T1125).",
    caveats: "It shows the last use only, not every use.",
    check: [
      "ConsentStore\\<capability>: one subkey per resource, for example webcam, microphone and location.",
      "Value: the permission set for the app, Allow, Deny or Prompt.",
      "NonPackaged\\<path>: desktop (non-Store) apps. The subkey name is the full executable path, with # in place of \\.",
      "LastUsedTimeStart and LastUsedTimeStop: QWORD FILETIME values for when the app started and stopped using the resource. A LastUsedTimeStop of 0 can mean the app still used it when the hive was collected.",
      "Scope: the SOFTWARE hive holds the system-wide settings. Per-user settings and usage are in each user's NTUSER.DAT.",
    ],
    related: ["consentstore-user", "microphone", "webcam"],
  },
  "consentstore-user": {
    answer:
      "The per-user ConsentStore shows which apps this user allowed to use the camera, microphone, location and other privacy resources. It records when an app last started and stopped using each resource.",
    attackerUse:
      "A remote access tool or unknown executable under webcam or microphone NonPackaged can show audio or video capture (T1123, T1125).",
    caveats: "It shows the last use only, not every use.",
    check: [
      "ConsentStore\\<capability>: one subkey per resource, for example webcam, microphone and location.",
      "Value: the permission set for the app, Allow, Deny or Prompt.",
      "NonPackaged\\<path>: desktop (non-Store) apps. The subkey name is the full executable path, with # in place of \\.",
      "LastUsedTimeStart and LastUsedTimeStop: QWORD FILETIME values for when the app started and stopped using the resource. A LastUsedTimeStop of 0 can mean the app still used it when the hive was collected.",
      "Scope: NTUSER.DAT holds the settings and usage times for one user. System-wide settings are in the SOFTWARE hive.",
    ],
    related: ["consentstore-global", "microphone", "webcam"],
  },
  "controlset-configuration": {
    answer:
      "The Select key shows which ControlSet the system used at the last boot. Use it to find the correct ControlSet00N to examine in an offline SYSTEM hive.",
    caveats:
      "An offline SYSTEM hive does not have CurrentControlSet. Always read Select\\Current before you read values under ControlSet00N.",
    check: [
      "Current: the number of the ControlSet that was CurrentControlSet. A value of 1 means ControlSet001.",
      "LastKnownGood: the ControlSet of the last successful boot.",
      "Failed: the ControlSet that did not boot, when a boot failed.",
    ],
    related: ["services", "system-info-current", "shutdown-time"],
  },
  "db-browser-for-sqlite": {
    answer:
      "This key shows that a user ran DB Browser for SQLite and holds its settings. These settings can include recently opened database files.",
    caveats:
      "Many applications and browsers store data in SQLite. Use of this tool can be normal work, or it can show that a user examined or changed application databases.",
    check: [
      "Software\\sqlitebrowser\\sqlitebrowser: read all values for database file paths and settings.",
      "Key LastWriteTime: the approximate time the application last saved its settings.",
    ],
    related: ["userassist", "recentdocs", "opensavemru", "4k-video-downloader"],
  },
  "default-printers": {
    answer:
      "This key lists printers known to the default (.DEFAULT) user profile. It can show local and network printers that were set up on the system.",
    caveats:
      "It shows that a printer was configured. It does not show that a user printed a document.",
    check: [
      "ConvertUserDevModesCount: the value names are printer names. Network printers show as \\\\server\\printer.",
      "Key LastWriteTime: the last time the printer list changed.",
    ],
    related: ["network-drive-mru", "network-shares"],
  },
  "desktop-activity-moderator-dam": {
    answer:
      "DAM records program execution for each user SID, in the same format as BAM. Windows uses it on some systems, often devices with modern standby.",
    caveats: "Many systems have no DAM entries. Always examine BAM too.",
    check: [
      "UserSettings\\<SID> subkeys: one subkey per user. Resolve the SID to an account name.",
      "Value names: the full program path in device form. Value data: the first 8 bytes are a FILETIME (UTC) of the last execution.",
    ],
    related: [
      "background-activity-moderator-bam",
      "appcompatcache",
      "userassist",
    ],
  },
  "desktop-iconlayouts": {
    answer:
      "IconLayouts records the items on a user's desktop and their positions. It can show files and shortcuts that were on the desktop when the layout was last saved.",
    caveats:
      "It holds no time per item. It shows the layout at the last save only.",
    check: [
      "IconLayouts: a binary value that holds the desktop item names and their grid positions.",
      "Look for file names that no longer exist on the desktop. They can show files that the user moved or deleted.",
      "Key LastWriteTime: the last time Explorer saved the desktop layout.",
    ],
    related: ["recentdocs", "user-shell-folders", "stardock-fences"],
  },
  "device-classes": {
    answer:
      "DeviceClasses lists Plug and Play device interfaces that Windows registered, including USB storage and portable devices. It helps show which devices were connected to the system.",
    attackerUse:
      "A USB storage device in this list can support an investigation of data theft by removable media (T1052.001).",
    caveats:
      "This key alone does not show the user who connected the device or the full connection history.",
    check: [
      "Interface class GUID subkeys: for example {53f56307-b6bf-11d0-94f2-00a0c91efb8b} for disk devices.",
      "Device subkey names: they contain the device instance ID with vendor, product and serial number.",
      "LastWriteTime of a device subkey: it can help estimate when Windows first registered the device.",
    ],
    related: [
      "usbstor",
      "usb",
      "mounted-devices",
      "windows-portable-devices",
      "mountpoints2",
    ],
  },
  dropbox: {
    answer:
      "This key shows that the Dropbox desktop client was set up for a user, and the local folder that it syncs.",
    attackerUse:
      "Cloud sync folders are a path for data exfiltration. Files copied into the sync folder leave the system without network tools (MITRE T1567.002).",
    caveats:
      "The key proves that the client was configured. It does not show which files were synced.",
    check: [
      "UserSyncRoots: the value name is the user SID and the data is the local Dropbox folder path.",
      "Key name: the SyncRootManager subkey name contains the provider name and the SID of the account.",
      "Key LastWriteTime: approximate time the sync root was registered or changed.",
    ],
    related: ["onedrive", "cloud-related-folders", "user-accounts-software"],
  },
  eraser: {
    answer:
      "This key shows that a user installed or ran Eraser, a tool that securely deletes files. It is potential evidence of anti-forensic activity.",
    attackerUse:
      "Secure deletion removes files so that recovery is not possible (MITRE T1070.004, File Deletion).",
    caveats: "The key does not list the files that were erased.",
    check: [
      "Software\\Eraser: read the values for the application settings and the erase method.",
      "Key LastWriteTime: the approximate time the application last saved its settings.",
      "Correlate with execution artifacts such as Prefetch, UserAssist and BAM to find when the tool ran.",
    ],
    related: [
      "file-shredder",
      "ccleaner",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  "event-logs-logging-status": {
    answer:
      "This key shows which Windows event log channels are enabled. A disabled channel means that its events are not recorded.",
    attackerUse:
      "Attackers disable channels such as PowerShell Operational, TaskScheduler Operational or Sysmon to hide their activity (MITRE T1562.002).",
    caveats:
      "Some channels are disabled by default. A disabled channel is suspicious only when it was enabled before or the organization enables it.",
    check: [
      "Channels\\<channel name>: each subkey is one event log channel.",
      "Enabled: 1 means the channel records events. 0 means it does not.",
      "Subkey LastWriteTime: approximate time the channel setting last changed. A recent change near the incident needs review.",
    ],
    related: [
      "application-event-log-providers",
      "system-event-log-providers",
      "powershell-info",
    ],
  },
  "exefile-shell-open-command": {
    answer:
      "This value sets the command that Windows runs to open any .exe file. A value other than the default shows a hijack that runs attacker code each time a program starts.",
    attackerUse:
      "Changing file associations gives persistence and code execution (MITRE T1546.001, Change Default File Association).",
    check: [
      '(default) in Classes\\Exefile\\Shell\\Open\\Command: normally "%1" %*. Any other binary or script path is suspicious.',
      "UsrClass copy: a per-user override that takes priority over the system value for that user.",
      "Key LastWriteTime: when the command was last changed.",
    ],
    related: [
      "file-extensions",
      "image-file-execution-options-injection",
      "run-ntuser",
      "run-system",
    ],
  },
  featureusage: {
    answer:
      "FeatureUsage counts how a user interacts with the Windows taskbar. It shows which applications the user ran, switched to, or launched from the taskbar, per user.",
    attackerUse:
      "An attacker tool that shows in AppSwitched proves interactive use of a GUI program, for example over RDP.",
    caveats:
      "The values are counts. They give no time per application, only the subkey LastWriteTime.",
    check: [
      "AppSwitched: the value names are applications, the data is a count of how often the user switched to that application window. This shows that a GUI application ran and was used.",
      "AppLaunch: counts of launches of applications pinned to the taskbar.",
      "AppBadgeUpdated: counts of badge (notification) updates on taskbar applications.",
      "ShowJumpView: counts of right-clicks on a taskbar application to open its jump list.",
      "TrayButtonClicked: counts for StartButton, SearchBox, ClockButton, ShowDesktopButton and other taskbar buttons. Each subkey LastWriteTime shows the last time one of its counts changed.",
    ],
    related: [
      "userassist",
      "background-activity-moderator-bam",
      "recentapps",
      "jumplistdata",
      "pinned-taskbar-items",
    ],
  },
  "file-extensions": {
    answer:
      "FileExts shows, per user, which programs were used to open each file type. It can show that a user opened a file type with a specific program.",
    caveats:
      "The key does not record the file names. Use RecentDocs or jump lists for the files.",
    check: [
      "Extension subkeys: one subkey per file extension, such as .ps1 or .zip.",
      "OpenWithList: the programs used to open that extension. MRUList gives the order, with the most recent first.",
      "UserChoice: ProgId is the default program that the user chose.",
      "Subkey LastWriteTime: approximate last time the association for that extension changed.",
    ],
    related: [
      "applicationassociationtoasts",
      "recentdocs",
      "opensavemru",
      "userassist",
    ],
  },
  "file-shredder": {
    answer:
      "This key shows that a user installed or ran File Shredder, a tool that securely deletes files. It is potential evidence of anti-forensic activity.",
    attackerUse:
      "Secure deletion removes files so that recovery is not possible (MITRE T1070.004, File Deletion).",
    caveats: "The key does not list the files that were shredded.",
    check: [
      "Software\\Shredder: read the values for the application settings.",
      "Key LastWriteTime: the approximate time the application last saved its settings.",
      "Correlate with execution artifacts such as Prefetch, UserAssist and BAM to find when the tool ran.",
    ],
    related: [
      "eraser",
      "ccleaner",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  filezilla: {
    answer:
      "This key shows that the FileZilla FTP client was installed on the system. FileZilla is a common tool for data exfiltration over FTP and SFTP.",
    attackerUse:
      "Attackers use FTP clients to move stolen data to their servers (MITRE T1048, Exfiltration Over Alternative Protocol).",
    caveats:
      "The registry key shows installation only. Connection details are in the user's AppData files, not in the registry.",
    check: [
      "WOW6432Node\\FileZilla Client: read the values for the install folder and version.",
      "Key LastWriteTime: the approximate time of the install or last update.",
      "Collect %APPDATA%\\FileZilla for each user. recentservers.xml and sitemanager.xml list the servers, ports and user names. Saved passwords in these files are Base64 encoded, not encrypted.",
      "filezilla.xml in the same folder holds recent local and remote folders.",
    ],
    related: ["winscp", "putty", "freefilesync", "goodsync", "userassist"],
  },
  "firewall-rules": {
    answer:
      "This key lists the Windows Defender Firewall rules on the system. It shows rules that allow or block traffic for programs and ports.",
    attackerUse:
      "Attackers add allow rules for their tools or for RDP, or disable rules, to permit traffic (T1562.004). Look for rules with an App path in user folders or with unusual names.",
    caveats:
      "This entry reads only ControlSet001. Rules can also come from Group Policy, which stores them in other keys. The key has no creation time for each rule.",
    check: [
      "Each value is one rule. The data is a pipe-separated string, for example v2.30|Action=Allow|Active=TRUE|Dir=In|Protocol=6|LPort=3389|App=...|Name=....",
      "Action, Dir and Active: whether the rule allows or blocks traffic, its direction, and whether it is on.",
      "App and LPort: the program and the local port that the rule covers.",
    ],
    related: [
      "rdp-connections-status",
      "portproxy-configuration",
      "services",
      "windows-defender",
    ],
  },
  firstfolder: {
    answer:
      "FirstFolder records the folder that an application first showed in its Open or Save As dialog for this user. It shows which applications used the common file dialog.",
    caveats: "It shows a starting folder, not a file that the user opened.",
    check: [
      "Numbered values: each holds the executable name and the folder path.",
      "MRUListEx: a binary list of the value numbers, most recent first.",
      "Key LastWriteTime: the time the most recent entry was written.",
    ],
    related: ["lastvisitedpidlmru", "opensavepidlmru", "cidsizemru"],
  },
  freefilesync: {
    answer:
      "This key shows that FreeFileSync was installed on the system. Attackers have used this synchronization tool to copy data to external storage.",
    attackerUse:
      "Attackers use sync tools to copy collected data to cloud or remote storage before an extortion attack.",
    caveats:
      "The registry key shows installation only. It does not show what was synchronized or when.",
    check: [
      "WOW6432Node\\FreeFileSync: read the values for the install folder.",
      "Key LastWriteTime: the approximate time of the install or last update.",
      "Look for FreeFileSync configuration files (*.ffs_gui, *.ffs_batch) and logs in the user profiles. They show the source and target folders of each sync.",
    ],
    related: ["goodsync", "filezilla", "winscp", "userassist"],
  },
  goodsync: {
    answer:
      "The GsServer service key shows that the GoodSync server component was installed. Attackers have used GoodSync to copy data to remote storage.",
    attackerUse:
      "Attackers use sync tools to move collected data to cloud or remote storage before an extortion attack.",
    caveats:
      "The service key shows installation only. It does not show which jobs ran or what data they copied.",
    check: [
      "ImagePath: the path of the GoodSync server executable.",
      "Start: the start type. 2 means the service starts automatically at boot.",
      "Key LastWriteTime: the approximate time of the service install or last change.",
      "Correlate with System event 7045 (service installed) and the GoodSync job logs in the user profiles.",
    ],
    related: ["services", "freefilesync", "filezilla", "winscp"],
  },
  "google-chrome": {
    answer:
      "These keys show that Google Chrome was installed or used by this user. They give the installed version and settings that Chrome writes to the registry.",
    attackerUse:
      "An Extensions subkey with an unknown extension ID can show a malicious browser extension (T1176).",
    caveats:
      "The browsing history is not in the registry. It is in the Chrome profile folder.",
    check: [
      "BLBeacon: the version value holds the Chrome version that last ran for this user.",
      "Extensions: when present, lists extensions installed from outside the Chrome Web Store.",
      "Key LastWriteTime: about the last time Chrome updated the key.",
    ],
    related: ["microsoft-edge", "internet-explorer", "ccleaner-browser"],
  },
  "hades-iocs": {
    answer:
      "These values are BitLocker startup policy settings. RECmd flags them because a ransomware group (noted as Hades) set them with a custom recovery message.",
    attackerUse:
      "Ransomware can use BitLocker to encrypt drives (MITRE T1486, Data Encrypted for Impact).",
    caveats:
      "Legitimate BitLocker policy uses the same value names. Compare with the expected Group Policy before you conclude.",
    check: [
      "RecoveryKeyMessage: the text shown on the BitLocker recovery screen. A ransom note or contact address here is a strong sign of attack.",
      "RecoveryKeyMessageSource: the RECmd notes link the value 2 to the Hades group.",
      "UseAdvancedStartup, EnableBDEWithNoTPM, UseTPM, UseTPMKey, UseTPMPIN, UseTPMKeyPIN: BitLocker startup options. Settings that allow BitLocker without a TPM can show preparation to encrypt the disk.",
      "Key LastWriteTime: when the policy was last changed.",
    ],
    related: ["user-account-control-uac", "windows-defender", "vss"],
  },
  "image-file-execution-options-injection": {
    answer:
      "These keys show programs that Windows starts when a target program starts or exits. A Debugger or monitor entry on a common or accessibility program is a strong sign of persistence.",
    attackerUse:
      "Attackers use these keys for persistence and privilege escalation (MITRE T1546.012, Image File Execution Options Injection; T1546.008 for accessibility tools).",
    caveats:
      "Some legitimate software and debugging setups create IFEO entries. Check the path and signer of each program.",
    check: [
      "Image File Execution Options\\<exe>\\Debugger: Windows runs this program instead of the target exe. Check entries for sethc.exe, utilman.exe and other accessibility tools.",
      "Image File Execution Options\\<exe>\\GlobalFlag: the value 0x200 turns on silent process exit monitoring for that exe.",
      "SilentProcessExit\\<exe>\\MonitorProcess: the program that runs when the target exe exits.",
      "Subkey LastWriteTime: when the entry was created or last changed.",
    ],
    related: [
      "exefile-shell-open-command",
      "run-system",
      "services",
      "winlogon",
    ],
  },
  "internet-explorer": {
    answer:
      "These keys hold Internet Explorer settings for this user. They show the home page, the download folder and which protocol handlers ran without a prompt.",
    caveats:
      "These are settings, not browsing history. The history is in the WebCache database. Windows 11 does not run Internet Explorer as a separate browser.",
    check: [
      "Main\\Start Page: the home page. An unexpected value can show a browser hijack.",
      "Download Directory: the last folder used to save downloads.",
      "ProtocolExecute\\<protocol>: protocols the user allowed to open external applications.",
      "Key LastWriteTime of each subkey: the last time that setting changed.",
    ],
    related: ["typedurls", "microsoft-edge", "google-chrome"],
    relatedEvents: {
      title: "WinINet proxy settings",
      slugs: ["wininet-config-proxyconfigchanged/5600"],
    },
  },
  jumplistdata: {
    answer:
      "JumplistData records programs that the user ran, with a time for each program. It is a per-user record of execution.",
    caveats:
      "This key is not on all Windows versions. Correlate the times with the jump list files in the user's Recent folder.",
    check: [
      "Value names: the application ID or the path of the program.",
      "Value data: a FILETIME (UTC). It is the last execution time of the program.",
    ],
    related: [
      "userassist",
      "background-activity-moderator-bam",
      "recentapps",
      "recentdocs",
    ],
  },
  lastvisitedpidlmru: {
    answer:
      "LastVisitedPidlMRU records which applications a user ran to open or save files through the common Open and Save As dialog, and the folder each one last used. It is evidence that the user ran those executables.",
    attackerUse:
      "Attacker tools that use a file dialog, for example to pick a file to exfiltrate or a payload to load, can appear here with the folder they used.",
    caveats:
      "Only applications that use the Windows common file dialog are recorded.",
    check: [
      "Numbered values: each holds the executable name as a Unicode string, then a shell item ID list (binary) of the last folder used.",
      "MRUListEx: a binary list of the value numbers, most recent first.",
      "Key LastWriteTime: the time the most recent entry (first in MRUListEx) was written.",
      "Correlate the folders with OpenSavePidlMRU to find the files that each application opened or saved.",
    ],
    related: [
      "opensavepidlmru",
      "firstfolder",
      "cidsizemru",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  logmein: {
    answer:
      "These keys show that LogMeIn software was installed. The service key shows remote access capability on the system, and the NTUSER key shows use by a specific user.",
    attackerUse:
      "Attackers install remote access tools such as LogMeIn to keep access. A remote access service on a server or workstation with no business need is a common sign of hands-on-keyboard intrusion (MITRE T1219, Remote Access Software).",
    caveats:
      "The registry keys do not record remote sessions. Confirm with the organization whether it uses LogMeIn.",
    check: [
      "Services\\LogMeIn: the service is installed. ImagePath shows the executable and Start shows the start type.",
      "Software\\LogMeIn in NTUSER: settings for LogMeIn products, such as GoToMeeting, for that user.",
      "Key LastWriteTime: the approximate time of the install or last change.",
      "Correlate with System event 7045 (service installed) and the LogMeIn logs on disk for remote sessions.",
    ],
    related: ["services", "teamviewer", "anydesk", "splashtop", "atera"],
  },
  logonbanner: {
    answer:
      "These values hold the caption and text of the notice that Windows shows before logon. They show what message every user saw at logon.",
    attackerUse:
      "Some ransomware writes its ransom note to these values so that the note appears before logon (T1491.001).",
    caveats:
      "Organizations often set a legal notice with Group Policy. Compare the text with the known corporate banner.",
    check: [
      "LegalNoticeCaption: the title of the notice. LegalNoticeText: the body text of the notice.",
      "The values are in two locations: Policies\\System and Winlogon. Examine both.",
    ],
    related: ["winlogon", "run-group-policy"],
  },
  logonstats: {
    answer:
      "LogonStats records when the user first logged on to the system. It helps to date when an account started to be used on this machine.",
    caveats:
      "It shows the first logon only, not later logons. Use the Security event log for logon history.",
    check: [
      "FirstLogonTime: the first logon of this user on the system.",
      "FirstLogonTimeOnCurrentInstallation: the first logon of this user on the current Windows installation. A difference from FirstLogonTime can point to an upgrade or reinstallation.",
      "Scope: per user, in NTUSER.DAT.",
    ],
    related: ["user-accounts-software", "user-accounts-sam"],
  },
  logonui: {
    answer:
      "LogonUI shows the last account that logged on interactively to the system. It helps identify who used the computer last.",
    caveats:
      "The key keeps only the last account. Use the Security event log (event 4624) for the full logon history.",
    check: [
      "LastLoggedOnUser and LastLoggedOnSAMUser: the last account in DOMAIN\\user or .\\user form.",
      "LastLoggedOnUserSID: the SID of that account. LastLoggedOnDisplayName: its display name.",
      "LastWriteTime of the key: the approximate time of that logon.",
    ],
    related: [
      "user-accounts-sam",
      "user-accounts-software",
      "logonstats",
      "winlogon",
    ],
  },
  "long-paths-enabled": {
    answer:
      "This value shows whether Win32 programs can use file paths longer than 260 characters. It is a system configuration setting.",
    caveats:
      "This value is on Windows 10 version 1607 and later. It does not prove that long paths exist on the disk.",
    check: [
      "LongPathsEnabled: 0 = disabled, 1 = enabled. Programs must also support long paths to use them.",
      "Path: the value is under Control\\FileSystem. Read it in the ControlSet that Select\\Current names.",
    ],
    related: [
      "ntfs-file-compression-status",
      "ntfs-lastaccess-timestamp-status",
    ],
  },
  "mac-addresses": {
    answer:
      "NetworkSetup2 holds the MAC addresses of the network interfaces of the system. A MAC address lets you match this host to DHCP, switch or wireless logs.",
    caveats:
      "This key is documented on Windows 10. Software can change the current MAC address, so it can differ from the hardware address.",
    check: [
      "Interfaces\\{GUID}\\Kernel subkey: one subkey per network interface.",
      "CurrentAddress: the MAC address in binary form.",
      "Match the interface GUID with the Tcpip Interfaces and network adapter keys.",
    ],
    related: [
      "network-adapters",
      "network-configuration-ipv4",
      "network-connections",
    ],
  },
  "macrium-reflect": {
    answer:
      "These keys show that Macrium Reflect backup software was installed and how it was used. They show the last backup command, where users stored disk images, and the Image Guardian protection status.",
    caveats:
      "FilesNotToSnapshotMacriumImage lists files that Macrium excludes from snapshots. These files are not in Macrium images. The keys do not prove that a backup finished without errors.",
    check: [
      "Recent Folders\\Image in NTUSER: folders where the user stored or opened Macrium image files. These can point to external disks or network shares that hold full copies of the system.",
      "LastRun: the last command line that Macrium Reflect ran.",
      "Licensee: the registered user name of the license.",
      "MIG\\Verified and ImageGuardian: the Macrium Image Guardian status. 1 means backup images are protected from changes by other programs.",
      "CBT\\Sequence: timestamps of the Changed Block Tracker, which records disk changes between backups.",
    ],
    related: ["vss", "mounted-devices", "usbstor", "network-drive-mru"],
  },
  microphone: {
    answer:
      "This key shows which applications used the microphone and when. It records the start and stop time of the last use for each application.",
    attackerUse:
      "An unknown executable under NonPackaged can show malware or a remote access tool that recorded audio (MITRE T1123).",
    caveats:
      "Only the last use per application is kept. Earlier sessions are overwritten. The same data exists per user in NTUSER.DAT.",
    check: [
      "LastUsedTimeStart and LastUsedTimeStop: FILETIME values for the last microphone use by an application.",
      "NonPackaged subkey: holds desktop applications. The subkey name is the executable path with # in place of \\.",
      "Packaged subkeys: hold Store applications by package name.",
      "Value: Allow or Deny shows the permission setting.",
    ],
    related: ["webcam", "consentstore-global", "consentstore-user"],
  },
  "microsoft-edge": {
    answer:
      "These keys show that Microsoft Edge was installed or used by this user. They give the installed version and settings that Edge writes to the registry.",
    caveats:
      "The browsing history is not in the registry. It is in the Edge profile folder. Edge is part of Windows, so presence alone does not prove use.",
    check: [
      "BLBeacon: the version value holds the Edge version that last ran for this user.",
      "Key LastWriteTime: about the last time Edge updated the key.",
    ],
    related: ["google-chrome", "internet-explorer", "typedurls"],
  },
  "microsoft-exchange-patch-status": {
    answer:
      "This key lists Exchange Server updates and the date each one was installed. It shows if the server had a fix for a known vulnerability at the time of an incident.",
    attackerUse:
      "Compare InstalledDate with the first attacker activity to show if a server was exploited before it was patched, for example with ProxyLogon or ProxyShell (MITRE T1190).",
    caveats:
      "Exchange cumulative updates and security updates are tracked in different ways. Confirm the build number with the Exchange version.",
    check: [
      "KB* subkeys: one subkey per installed Exchange update.",
      "PackageName: the name of the update.",
      "InstalledDate: the date the update was installed.",
    ],
    related: ["add-remove-programs-entries", "products", "system-info-current"],
  },
  "microsoft-office": {
    answer:
      "These keys show the accounts that signed in to Microsoft Office for this user. They link a Windows user to an email address and a Microsoft 365 identity.",
    attackerUse:
      "An email address that does not belong to the organization can show a personal account used to move data.",
    caveats:
      "The data shows Office sign-ins, not mailbox access or the email content.",
    check: [
      "EmailAddress and EmailAddresses: the email addresses registered with Office.",
      "FirstName, LastName, FriendlyName and Initials: the name of the Office user.",
      "Identities\\*\\AuthHistory and Profiles: show when the user first authenticated to Microsoft 365 on this system.",
    ],
    related: [
      "microsoft-office-mru",
      "microsoft-office-trusted-documents",
      "onedrive",
      "stored-identities",
    ],
  },
  "microsoft-office-mru": {
    answer:
      "The Office MRU lists the documents and folders that a user recently opened in each Office application. It records the last time each file was opened.",
    attackerUse:
      "Malicious documents opened by the user, for example from a phishing email (T1566.001), show here with their full path and open time.",
    check: [
      "File MRU: values Item 1, Item 2 and so on. A lower item number is more recent.",
      "Item data: a string such as [F00000000][T01D...][O00000000]*C:\\path\\file.docx. The hex after T is a FILETIME of the last open.",
      "User MRU\\<account>: Office 2013 and later keep the list per signed-in account, for example LiveId_ or AD_ followed by an ID. This links the files to an account.",
      "Place MRU: the folders that the user recently used in Office.",
    ],
    related: [
      "microsoft-office",
      "microsoft-office-trusted-documents",
      "recentdocs",
      "opensavepidlmru",
      "jumplistdata",
    ],
  },
  "microsoft-office-trusted-documents": {
    answer:
      "TrustRecords lists Office documents that the user chose to trust, for example by clicking Enable Editing or Enable Content. It is strong evidence that a user opened a document and allowed its content.",
    attackerUse:
      "A trusted document in Downloads or an Outlook temp folder, with macros enabled, is a common sign of phishing initial access (MITRE T1204.002, T1566.001).",
    caveats:
      "The record stays after the document is deleted. It does not show what the macro did.",
    check: [
      "Value names: the full path or URL of each trusted document.",
      "Value data: binary. The first 8 bytes are a FILETIME of when the document was trusted.",
      "Last 4 bytes FF FF FF 7F: the user enabled macros or content in the document.",
      "This key is per user and per Office application, such as Word or Excel.",
    ],
    related: [
      "microsoft-office-mru",
      "microsoft-office",
      "connections-made-by-ms-office",
      "recentdocs",
      "opensavemru",
    ],
  },
  "microsoft-security-essentials": {
    answer:
      "These values show the protection settings of Microsoft Security Essentials or Microsoft Antimalware. They show whether someone turned protection off or added exclusions.",
    attackerUse:
      "Attackers turn off security tools or add exclusions before they run malware (MITRE T1562.001, Disable or Modify Tools).",
    caveats:
      "Microsoft Security Essentials is for older Windows versions. On Windows 8 and later, see the Windows Defender keys.",
    check: [
      "DisableRealtimeMonitoring: 1 means real-time protection is off.",
      "DisableRoutinelyTakingAction: 1 means detected threats are not acted on automatically.",
      "DisableArchiveScanning and DisableRemovableDriveScanning: 1 means that scan type is off.",
      "Exclusions subkeys: paths, extensions and processes that the product does not scan. Attacker tools in these lists are suspicious.",
      "Key LastWriteTime: when the setting was last changed.",
    ],
    related: [
      "windows-defender",
      "windows-defender-status",
      "symantec-endpoint-protection",
    ],
  },
  mobaxterm: {
    answer:
      "These keys show that MobaXterm was installed and used, and they can hold saved credentials for remote hosts. They show which systems a user connected to with saved passwords.",
    attackerUse:
      "Attackers who control a user profile can dump MobaXterm saved credentials and use them for lateral movement (MITRE T1555, Credentials from Password Stores).",
    caveats:
      "The portable version of MobaXterm stores its settings in MobaXterm.ini next to the executable, not in the registry.",
    check: [
      "M: the master password data. MobaXterm uses the master password to protect the saved credentials.",
      "P: saved passwords. Each value name contains the protocol, user name and host. The data is encrypted.",
      "C: saved credentials. The value names show the credential names, and the data is encrypted.",
      "Key LastWriteTime: the approximate time a credential was last added or changed.",
    ],
    related: [
      "mobaxterm-sessions",
      "putty",
      "winscp",
      "terminal-server-client-rdp",
    ],
  },
  "mobaxterm-sessions": {
    answer:
      "This key holds the MobaXterm session list of a user. It shows the remote hosts, ports and user names that the user saved for SSH, RDP and other connections.",
    attackerUse:
      "Saved sessions show the systems that an account can reach, so attackers can use them to plan lateral movement (MITRE T1021, Remote Services).",
    caveats:
      "A saved session shows a configured connection. It does not prove that a connection occurred. The portable version stores sessions in MobaXterm.ini, not in the registry.",
    check: [
      "SOFTWARE\\MobaXterm in NTUSER: read the session values. Each saved session contains the session type, host name, port and user name.",
      "Key LastWriteTime: the approximate time a session was last added or changed.",
    ],
    related: ["mobaxterm", "putty", "winscp", "terminal-server-client-rdp"],
  },
  "mounted-devices": {
    answer:
      "MountedDevices maps drive letters and volume GUIDs to physical disks and partitions. It links a USB device to the drive letter and volume GUID it received.",
    caveats:
      "The key LastWriteTime is for the whole key, not for each value. It does not tell when a specific device was connected.",
    check: [
      "\\DosDevices\\X: values: the drive letter assigned to a volume.",
      "\\??\\Volume{GUID} values: the volume GUID. Match it with MountPoints2 to find the user.",
      "Value data for removable devices: a UTF-16 device path that includes the USBSTOR vendor, product and serial number.",
      "Value data for fixed MBR disks: a 4-byte disk signature followed by an 8-byte partition offset. GPT disks use a DMIO:ID: prefix and a GUID.",
    ],
    related: [
      "usbstor",
      "usb",
      "mountpoints2",
      "volume-info-cache",
      "windows-portable-devices",
    ],
  },
  mountpoints2: {
    answer:
      "MountPoints2 shows which volumes and network shares a specific user had mounted. It links a USB device or share to a user account.",
    attackerUse:
      "##server#share entries can show lateral movement through admin shares such as C$ or ADMIN$ (MITRE T1021.002).",
    caveats:
      "The subkey timestamp can change for reasons other than a new mount. Use it as an approximate time.",
    check: [
      "{GUID} subkeys: volume GUIDs. Match them with the \\??\\Volume{GUID} values in MountedDevices to identify the device.",
      "##server#share subkeys: network shares the user connected to.",
      "Subkey LastWriteTime: approximate last time this user mounted the volume or share.",
      "This key is per user, in NTUSER.DAT.",
    ],
    related: [
      "mounted-devices",
      "usbstor",
      "usb",
      "network-drive-mru",
      "network-shares",
    ],
  },
  "muicache-2000-xp-2003": {
    answer:
      "MuiCache shows programs that the user ran on Windows 2000, XP and 2003. Windows adds a program to it when the shell reads the program's description.",
    attackerUse:
      "Malware that a user ran can stay in MuiCache after the file is deleted. An empty or strange description can point to a packed or custom tool.",
    caveats:
      "MuiCache has no timestamp for each entry. The key LastWriteTime applies only to the latest change.",
    check: [
      "Value names: the full path of the executable.",
      "Value data: the FileDescription string from the version information of the executable.",
      "This key is per user, so each entry belongs to one user.",
    ],
    related: ["muicache-vista", "userassist", "appcompatcache"],
  },
  "muicache-vista": {
    answer:
      "MuiCache shows programs that the user ran on Windows Vista and later. It is a per-user list stored in UsrClass.dat.",
    attackerUse:
      "Malware that a user ran can stay in MuiCache after the file is deleted. An empty or strange description can point to a packed or custom tool.",
    caveats:
      "MuiCache has no timestamp for each entry. It records programs that the shell launched, so programs that started without the shell can be absent.",
    check: [
      "Value names: the full path of the executable with a suffix such as .FriendlyAppName or .ApplicationCompany.",
      "Value data: the FileDescription or CompanyName string from the version information of the executable.",
      "LastWriteTime of the key: the time of the latest change, not the time of each program.",
    ],
    related: [
      "muicache-2000-xp-2003",
      "userassist",
      "appcompatcache",
      "background-activity-moderator-bam",
    ],
  },
  "network-adapters": {
    answer:
      "This key lists the network adapters that Windows installed, including virtual and VPN adapters. It shows which network hardware and software the system had.",
    attackerUse:
      "An unexpected VPN or tunnel adapter, such as a TAP adapter, can show tunneling software that an attacker installed (T1572).",
    check: [
      "Subkeys 0000, 0001 and so on: one subkey per adapter.",
      "DriverDesc: the adapter name. NetCfgInstanceId: the interface GUID. Use the GUID to find the IP settings under Tcpip\\Parameters\\Interfaces.",
    ],
    related: [
      "network-configuration-ipv4",
      "network-configuration-ipv6",
      "mac-addresses",
      "network-connections",
    ],
  },
  "network-configuration-ipv4": {
    answer:
      "This key holds the IPv4 configuration of each network interface, including DHCP lease data. It shows the IP addresses the system used and when it got them.",
    caveats:
      "The key keeps only the last configuration of each interface. Earlier IP addresses are not kept here.",
    check: [
      "Interfaces\\{GUID} subkeys: one subkey per interface. Match the GUID with the network adapter key.",
      "IPAddress (static) or DhcpIPAddress (DHCP): the IP address of the interface. EnableDHCP shows which one applies.",
      "DhcpServer, DhcpDefaultGateway, DhcpNameServer and DhcpDomain: the network that gave the lease. DhcpDomain often names the network.",
      "LeaseObtainedTime and LeaseTerminatesTime: Unix epoch times (seconds since 1970, UTC) of the last DHCP lease.",
    ],
    related: [
      "network-adapters",
      "network-configuration-ipv6",
      "network-connections",
      "mac-addresses",
    ],
  },
  "network-configuration-ipv6": {
    answer:
      "This key holds the IPv6 configuration of each network interface. It shows the IPv6 settings and DHCPv6 data that the system used.",
    caveats:
      "Many systems get IPv6 addresses by autoconfiguration, and Windows does not store those addresses here. Examine the IPv4 key for most investigations.",
    check: [
      "Interfaces\\{GUID} subkeys: one subkey per interface. Match the GUID with the network adapter key.",
      "Look at the values that are present for each interface. Many interfaces have only a small number of values.",
    ],
    related: [
      "network-configuration-ipv4",
      "network-adapters",
      "network-connections",
    ],
  },
  "network-connections": {
    answer:
      "NetworkList records every network that the system connected to, with the first and last connection times. It shows where a laptop was used, for example a home Wi-Fi or a hotel network.",
    attackerUse:
      "A connection to an unknown Wi-Fi network or mobile hotspot can show a path for data theft outside the corporate network (T1011).",
    caveats:
      "The key shows only the first and last connection for each network, not every connection.",
    check: [
      "Profiles\\{GUID}: ProfileName is the network name or Wi-Fi SSID. DateCreated is the first connection and DateLastConnected is the last connection.",
      "DateCreated and DateLastConnected: 16-byte SYSTEMTIME structures in local time, not UTC.",
      "NameType: 0x47 = wireless, 0x06 = wired, 0x17 = mobile broadband. Category: 0 = public, 1 = private, 2 = domain.",
      "Signatures\\Managed and Signatures\\Unmanaged: DefaultGatewayMac is the MAC address of the gateway. Use it to identify a physical location. ProfileGuid links to the profile.",
    ],
    related: [
      "network-configuration-ipv4",
      "network-adapters",
      "mac-addresses",
      "system-time-zone-information",
    ],
    relatedEvents: {
      title: "Wi-Fi network names in DHCP logs",
      slugs: ["dhcp-client-admin/50067"],
    },
  },
  "network-drive-mru": {
    answer:
      "This key lists network shares that the user mapped with the Map Network Drive dialog. It shows which file servers the user connected to.",
    attackerUse:
      "Mapped admin shares or unusual servers can show lateral movement or data staging (MITRE T1021.002).",
    caveats:
      "Drives mapped with net use on the command line do not appear here. Look in MountPoints2 for them.",
    check: [
      "Values a, b, c and so on: each value is a UNC path such as \\\\server\\share.",
      "MRUList: the order of use. The first letter is the most recent entry.",
      "Key LastWriteTime: the time the most recent entry was added or used.",
      "This key is per user, in NTUSER.DAT.",
    ],
    related: [
      "mountpoints2",
      "network-shares",
      "typedpaths",
      "network-connections",
    ],
  },
  "network-shares": {
    answer:
      "This artifact shows the network drives that a user mapped and the shares that this computer offers to the network. The NTUSER Network key shows which remote shares a user connected to as a persistent drive letter.",
    attackerUse:
      "Attackers map remote shares, such as C$ or ADMIN$, to move files and tools between hosts (T1021.002). An unknown share in LanmanServer\\Shares can show a staging location for data collection or exfiltration.",
    caveats:
      "The Network key keeps only persistent mappings. A drive mapped without the persistent option, or removed later, does not stay here.",
    check: [
      "Network\\<drive letter> subkeys (NTUSER): one subkey per persistent mapped drive. The subkey name is the drive letter.",
      "RemotePath: the UNC path of the share, for example \\\\server\\share. UserName: the account used for the connection, when it is different from the logged-on user.",
      "LastWriteTime of a drive letter subkey: an approximate time when the mapping was created or last changed.",
      "LanmanServer\\Shares (SYSTEM): one value per share that this computer offers. The value name is the share name. The data contains the local Path and other share settings.",
    ],
    related: ["network-drive-mru", "mountpoints2", "typedpaths"],
    relatedEvents: {
      title: "SMB connection attempts",
      slugs: ["smbserver-audit/3000", "smbserver-security/551"],
    },
  },
  "ntfs-file-compression-status": {
    answer:
      "This value shows whether NTFS file compression is allowed on the system. It is a file system configuration setting.",
    caveats: "The value does not show which files are compressed.",
    check: [
      "NtfsDisableCompression: 0 = compression is enabled, 1 = compression is disabled. A change needs a restart.",
      "Path: the value is under Control\\FileSystem. The fsutil behavior query disablecompression command reads the same setting on a live system.",
    ],
    related: [
      "ntfs-file-encryption-status",
      "ntfs-lastaccess-timestamp-status",
    ],
  },
  "ntfs-file-encryption-status": {
    answer:
      "This value shows whether NTFS file encryption (EFS) is allowed on the system. If EFS is enabled, files on the disk can be encrypted per user.",
    attackerUse:
      "Some ransomware uses EFS to encrypt files (T1486). An enabled setting allows this method.",
    caveats:
      "The value does not show which files are encrypted. EFS is a different feature from BitLocker.",
    check: [
      "NtfsDisableEncryption: 0 = encryption is enabled, 1 = encryption is disabled. A change needs a restart.",
      "Path: the value is under Control\\FileSystem. The fsutil behavior query disableencryption command reads the same setting on a live system.",
    ],
    related: [
      "ntfs-file-compression-status",
      "virtual-memory-pagefile-encryption-status",
    ],
  },
  "ntfs-lastaccess-timestamp-status": {
    answer:
      "This value shows whether NTFS updates the last access time of files. It tells you if file last access times on this system are reliable.",
    caveats:
      "NTFS can delay a last access update for up to one hour. When updates are disabled, do not use last access times to prove that a file was opened.",
    check: [
      "NtfsDisableLastAccessUpdate on Windows 10 version 1803 and later: 0x80000000 = user managed, enabled. 0x80000001 = user managed, disabled. 0x80000002 = system managed, enabled. 0x80000003 = system managed, disabled.",
      "System managed mode: Windows enables updates at boot when the system volume is 128 GiB or smaller, and disables them on larger volumes.",
      "Before Windows 10 version 1803, the value is 0 (enabled) or 1 (disabled). Windows Vista and later disable the updates by default.",
    ],
    related: ["ntfs-file-compression-status", "prefetch-status"],
  },
  onedrive: {
    answer:
      "These keys show that OneDrive was set up for a user, where the OneDrive folder is on disk, and which accounts and Office cloud locations the user accessed.",
    attackerUse:
      "A business or personal OneDrive account that does not belong to the organization can show data exfiltration (MITRE T1567.002).",
    caveats:
      "The registry shows configuration and locations, not a list of synced files. Use the OneDrive logs and sync database for file-level detail.",
    check: [
      "Environment\\OneDriveConsumer: the local path of the personal OneDrive folder for this user.",
      "SyncEngines\\Providers\\OneDrive: MountPoint is the local folder, UrlNamespace is the cloud URL, and LastModifiedTime records the last change.",
      "SyncRootManager\\OneDrive*\\UserSyncRoots: the value name is the user SID and the data is the local sync folder.",
      "Office\\...\\Common\\Internet\\Server Cache: lists OneDrive and SharePoint URLs that Office used, which shows cloud locations the user opened.",
    ],
    related: [
      "dropbox",
      "cloud-related-folders",
      "microsoft-office",
      "microsoft-office-mru",
      "user-shell-folders",
    ],
  },
  opensavemru: {
    answer:
      "OpenSaveMRU lists files that a user opened or saved through the Windows Open and Save As dialog on Windows XP. It shows full paths per file extension.",
    caveats: "Windows Vista and later use OpenSavePidlMRU instead.",
    check: [
      "Subkeys per extension: each holds the recent files with that extension. The * subkey holds recent files of all types.",
      "Values a, b, c and so on: each holds a full file path as a string.",
      "MRUList: a string of value letters, most recent first.",
      "Key LastWriteTime: the time the most recent entry in that subkey was written.",
    ],
    related: ["opensavepidlmru", "lastvisitedpidlmru", "recentdocs"],
  },
  opensavepidlmru: {
    answer:
      "OpenSavePidlMRU lists files that a user opened or saved through the Windows Open and Save As dialog. It shows which files, including files on network shares and removable drives, the user handled in applications.",
    attackerUse:
      "Files that an attacker picked in a dialog, for example archives to upload or tools to load, show here with their path.",
    caveats:
      "It records the dialog use only. Files opened with a double-click in Explorer show in RecentDocs, not here.",
    check: [
      "Subkeys per extension: each holds recent files with that extension. The * subkey holds recent files of all types.",
      "Numbered values: each holds a shell item ID list (binary) that a parser decodes into the full path.",
      "MRUListEx: a binary list of the value numbers, most recent first.",
      "Key LastWriteTime: the time the most recent entry in that subkey was written.",
    ],
    related: [
      "lastvisitedpidlmru",
      "firstfolder",
      "recentdocs",
      "cidsizemru",
      "microsoft-office-mru",
    ],
  },
  "pinned-taskbar-items": {
    answer:
      "TaskBand lists the items pinned to the user's taskbar. It shows which programs the user or a setup process chose to keep on the taskbar.",
    caveats:
      "A pin does not prove that the program ran. Windows, an OEM image or a policy can add pins.",
    check: [
      "Favorites: a binary value that holds shell item data for each pinned shortcut, with its target path.",
      "Key LastWriteTime: the last time the pinned items changed.",
    ],
    related: ["featureusage", "userassist", "jumplistdata"],
  },
  "portproxy-configuration": {
    answer:
      "This key holds the port forwarding rules set with netsh interface portproxy. A rule shows that the host forwards traffic from one address and port to another.",
    attackerUse:
      "Attackers use port proxy rules to tunnel RDP or other traffic through a compromised host (MITRE T1090.001, Internal Proxy).",
    caveats:
      "The rules persist across reboots. Administrators also use port proxy for legitimate reasons.",
    check: [
      "Value name: the listen address and port, as listenaddress/listenport.",
      "Value data: the destination address and port, as connectaddress/connectport.",
      "Key LastWriteTime: when the rules last changed.",
    ],
    related: [
      "firewall-rules",
      "rdp-connections-status",
      "network-configuration-ipv4",
      "services",
    ],
  },
  "powershell-info": {
    answer:
      "RECmd flags this key as an indicator of a Cobalt Strike reflection attack linked to LockBit 2.0. The presence of the key on a host is worth investigation.",
    caveats:
      "Public documentation of this key is limited. Treat it as a lead and confirm with PowerShell event logs and other evidence.",
    check: [
      "Microsoft\\PowerShell\\info: review any values and data in this key.",
      "Key LastWriteTime: approximate time of creation or change. Compare it with other attack activity.",
    ],
    related: ["restricted-admin-status", "windows-defender", "services"],
  },
  "prefetch-status": {
    answer:
      "This value shows whether Windows creates prefetch files. It tells you if you can expect .pf files in C:\\Windows\\Prefetch as evidence of execution.",
    attackerUse:
      "Attackers can set EnablePrefetcher to 0 to stop the creation of execution evidence (T1562).",
    caveats:
      "When prefetch is disabled, use other execution artifacts, such as BAM, AppCompatCache and Amcache.",
    check: [
      "EnablePrefetcher: 0 = disabled, 1 = application prefetch, 2 = boot prefetch, 3 = application and boot prefetch.",
      "Windows client versions use 3 by default. Windows Server versions disable prefetch by default.",
    ],
    related: [
      "appcompatcache",
      "background-activity-moderator-bam",
      "userassist",
    ],
  },
  "processor-information": {
    answer:
      "These values show the processor architecture and model of the system. They help you select the correct tools and memory analysis profiles.",
    check: [
      "PROCESSOR_ARCHITECTURE: for example AMD64, x86 or ARM64.",
      "PROCESSOR_IDENTIFIER, PROCESSOR_LEVEL and PROCESSOR_REVISION: the processor family, model and stepping.",
    ],
    related: ["system-info-current", "system-info-historical"],
  },
  products: {
    answer:
      "This key lists software installed with Windows Installer (MSI), per user SID. It shows what was installed, for which account, when, and from where.",
    attackerUse:
      "InstallSource can show an MSI installed from a download or a network share, for example a remote access tool (MITRE T1219).",
    caveats:
      "Only MSI installations appear here. Programs installed with other installers or copied as portable files do not.",
    check: [
      "UserData\\<SID>: the SID shows the account that installed the product. S-1-5-18 is a per-machine installation.",
      "Products\\<packed GUID>\\InstallProperties: DisplayName, Publisher and DisplayVersion identify the product.",
      "InstallDate: a YYYYMMDD string. InstallSource: the folder the MSI came from.",
      "LocalPackage: the cached MSI file under C:\\Windows\\Installer.",
    ],
    related: [
      "add-remove-programs-entries",
      "app-paths",
      "windows-app-list",
      "microsoft-exchange-patch-status",
    ],
  },
  putty: {
    answer:
      "The PuTTY key shows the SSH hosts that a user connected to or saved. SshHostKeys shows hosts that the user accepted a host key for, which is good evidence of a connection.",
    attackerUse:
      "Attackers use PuTTY and plink for SSH lateral movement and for tunnels (MITRE T1021.004, Remote Services: SSH; T1572, Protocol Tunneling).",
    caveats:
      "A host key entry shows the first accepted connection, not each later connection. Plink and other tools built on PuTTY also write SshHostKeys.",
    check: [
      "Sessions subkeys: each saved session. Session names are URL encoded (%20 is a space). Read HostName, UserName, PortNumber and Protocol.",
      "SshHostKeys: one value for each accepted host key. The value name has the form <keytype>@<port>:<host>, for example rsa2@22:192.168.1.10.",
      "Key LastWriteTime of SshHostKeys: the approximate time a new host key was last accepted.",
      "Sessions with a ProxyHost or PortForwardings value can show tunnels through the system.",
    ],
    related: [
      "winscp",
      "mobaxterm-sessions",
      "filezilla",
      "terminal-server-client-rdp",
      "userassist",
    ],
  },
  "qnap-qfinder": {
    answer:
      "These values show that a user installed QNAP Qfinder and found QNAP NAS devices on the network. They identify each NAS by name, IP address and model.",
    caveats:
      "A listed NAS shows that Qfinder discovered it. It does not prove that the user logged on to it or copied data to it.",
    check: [
      "WOL\\* subkeys: one subkey for each NAS that Qfinder found.",
      "SvrName and SvrIPAddr: the name and IP address of the NAS.",
      "SvrModel, SvrType and SvrVersion: the device model, type and firmware version.",
      "InstallDate: the date Qfinder was installed for this user.",
    ],
    related: ["network-drive-mru", "mountpoints2", "network-shares"],
  },
  radar: {
    answer:
      "RADAR lists programs that Windows flagged for high memory use. An entry proves that the program ran on the system at or before the detection time.",
    attackerUse:
      "Threat reports list malware names, such as REMCOS.EXE, under this key. It can show execution of a tool when other execution artifacts are gone.",
    caveats:
      "RADAR records only processes that commit a large part of physical memory. Most programs never appear here. The key stores only the executable name, not the path.",
    check: [
      "DiagnosedApplications\\<exe name> subkeys: one subkey per program that Windows flagged.",
      "LastDetectionTime: a FILETIME (UTC). It is the time when Windows detected the memory use, not the start time.",
    ],
    related: [
      "appcompatcache",
      "background-activity-moderator-bam",
      "muicache-vista",
    ],
  },
  "rdp-connections-status": {
    answer:
      "This value shows whether the host accepts inbound Remote Desktop connections. A change to 0 can show that someone enabled RDP for remote access.",
    attackerUse:
      "Attackers enable RDP to get interactive access (MITRE T1021.001, Remote Desktop Protocol; T1112, Modify Registry).",
    caveats: "A Group Policy setting can override this value.",
    check: [
      "fDenyTSConnections: 0 means inbound RDP is allowed. 1 means inbound RDP is denied.",
      "Key LastWriteTime: when the Terminal Server key was last changed. Other values in the key can also update it.",
    ],
    related: [
      "rdp-user-authentication-status",
      "shadow-rdp-sessions",
      "firewall-rules",
      "restricted-admin-status",
      "terminal-server-client-rdp",
    ],
  },
  "rdp-user-authentication-status": {
    answer:
      "This value shows whether Network Level Authentication (NLA) is required for Remote Desktop connections. A value of 0 lets clients reach the logon screen before they authenticate.",
    attackerUse:
      "Attackers turn off NLA to make RDP access easier or to allow some RDP attacks (MITRE T1112, Modify Registry).",
    check: [
      "UserAuthentication: 1 means NLA is required. 0 means NLA is not required.",
      "Key LastWriteTime: when the RDP-Tcp settings were last changed.",
    ],
    related: [
      "rdp-connections-status",
      "shadow-rdp-sessions",
      "restricted-admin-status",
      "firewall-rules",
    ],
  },
  recent: {
    answer:
      "These keys hold application recent-item lists that some Microsoft programs keep under a subkey named Recent. They show files or items that the user used in that program.",
    caveats:
      "There is no common format. Check the program before you read the order or the data.",
    check: [
      "Software\\Microsoft\\<product>\\<version>\\Recent: the parent path names the program.",
      "Values: the format depends on the program. Most hold file paths as strings.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: ["recentdocs", "recent-file-list", "recent-document-list"],
  },
  "recent-document-list": {
    answer:
      "Recent Document List keys hold the documents that a program recently opened for this user. They show the program use and the files involved.",
    caveats:
      "There is no common format. Check the program before you read the order or the data.",
    check: [
      "Software\\<vendor>\\<product>\\Settings\\Recent Document List: the parent path names the program.",
      "Values: the format depends on the program. Most hold file paths as strings.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: ["recent-file-list", "recent-folder-list", "recentdocs"],
  },
  "recent-file-list": {
    answer:
      "Recent File List keys hold the files that a program recently opened for this user. Paint and WordPad, and many other programs, keep this list.",
    check: [
      "File1, File2 and so on: full file paths as strings. File1 is usually the most recent.",
      "Software\\<vendor>\\<product>\\Recent File List: the parent path names the program.",
      "Key LastWriteTime: the last time the list changed, which usually matches the open of File1.",
      "The Microsoft Store versions of Paint and WordPad keep the list in their own app settings hive, not in NTUSER.DAT.",
    ],
    related: [
      "recent-folder-list",
      "recentdocs",
      "opensavepidlmru",
      "lastvisitedpidlmru",
      "db-browser-for-sqlite",
    ],
  },
  "recent-folder-list": {
    answer:
      "Recent Folder List keys hold the folders that a program recently used for this user. They show where the user worked in that program.",
    check: [
      "Software\\<vendor>\\<product>\\Recent Folder List: the parent path names the program.",
      "Values: the format depends on the program. Most hold folder paths as strings.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: [
      "recent-file-list",
      "recent-document-list",
      "lastvisitedpidlmru",
      "winmerge",
    ],
  },
  recentapps: {
    answer:
      "RecentApps records programs that the user ran and files opened with them, with a launch count and a last access time. It is a per-user record of execution.",
    caveats:
      "Only some early Windows 10 builds write this key. Most current systems do not have it.",
    check: [
      "GUID subkeys: one subkey per program. AppId or AppPath identifies the program.",
      "LaunchCount: the number of times the program started. LastAccessedTime: a FILETIME (UTC) of the last use.",
      "RecentItems subkey: files that were opened with the program, with their path and last access time.",
    ],
    related: [
      "userassist",
      "jumplistdata",
      "recentdocs",
      "background-activity-moderator-bam",
    ],
  },
  recentdocs: {
    answer:
      "RecentDocs lists files and folders that a user recently opened, mainly through File Explorer. It shows file names the user handled, grouped by extension.",
    caveats:
      "It stores the file name, not the full path. Use LNK files or jump lists to find the path.",
    check: [
      "RecentDocs root key: the most recent items of all types.",
      "Subkeys per extension and the Folder subkey: recent items of that type.",
      "Numbered values: binary data that holds the file name as a Unicode string, then the name of the matching shortcut in the Recent folder.",
      "MRUListEx: a binary list of the value numbers, most recent first.",
      "Key LastWriteTime: the time the first item in MRUListEx of that subkey was opened.",
    ],
    related: [
      "opensavepidlmru",
      "jumplistdata",
      "microsoft-office-mru",
      "typedpaths",
      "wordwheelquery",
    ],
  },
  recentfind: {
    answer:
      "RecentFind keys hold search terms that some Microsoft programs keep for the user. They show what the user searched for in that program.",
    caveats:
      "These are program searches, not File Explorer searches. File Explorer searches are in WordWheelQuery.",
    check: [
      "Software\\Microsoft\\<product>\\<version>\\RecentFind: the parent path names the program.",
      "Values: the search terms. The format depends on the program.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: ["wordwheelquery", "typedpaths"],
  },
  "regedit-exe-last-run": {
    answer:
      "This key shows the last registry key that the user had open in Registry Editor. It proves that the user ran regedit.exe and shows what they looked at.",
    attackerUse:
      "A LastKey value that points to a persistence location, such as a Run key or Services, can show manual changes to the registry (T1112).",
    caveats:
      "The key shows only the last location. It does not show which values the user changed.",
    check: [
      "LastKey: the path of the registry key that was selected when Registry Editor closed.",
      "Favorites subkey: registry keys that the user saved as favorites.",
      "LastWriteTime of the key: the approximate time when Registry Editor last closed.",
    ],
    related: [
      "registry-editor-usage",
      "userassist",
      "run-ntuser",
      "run-system",
    ],
  },
  "registry-editor-usage": {
    answer:
      "These values show that a user opened Registry Editor and which key they last viewed. Favorites show keys the user saved to return to.",
    attackerUse:
      "A LastKey under a persistence or security setting, for example a Run key or Windows Defender, can show manual registry changes by an attacker (T1112).",
    check: [
      "LastKey: the full path of the key open when the user last closed Registry Editor.",
      "Favorites: value names are the favorite names, data is the key path.",
      "Key LastWriteTime of Regedit: about the last time the user closed Registry Editor.",
    ],
    related: [
      "regedit-exe-last-run",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  remoteutilities: {
    answer:
      "These keys show that the Remote Utilities host (RManService) was installed as a service or run as a portable copy. Remote Utilities is a legitimate remote access tool that attackers also use for hands-on access.",
    attackerUse:
      "Attackers install remote access tools as a service to keep access to the host (MITRE T1219, Remote Access Software).",
    check: [
      "Services\\RManService: the service entry. ImagePath shows the install path and Start shows how the service starts.",
      "Host\\Parameters (SYSTEM or NTUSER): the host configuration. Decode the Base64 data in values such as InternetId and Security to read the settings.",
      "NTUSER Host\\Parameters with the General value: points to a portable copy that ran under that user.",
      "Key LastWriteTime: the last change to the configuration. Use it as an approximate install or configuration time.",
    ],
    related: [
      "services",
      "add-remove-programs-entries",
      "anydesk",
      "splashtop",
      "teamviewer",
    ],
  },
  "restricted-admin-status": {
    answer:
      "This value shows whether Restricted Admin mode for RDP is turned on. When it is on, an attacker can use an NTLM hash to log on over RDP without the password.",
    attackerUse:
      "Attackers set DisableRestrictedAdmin to 0 to allow pass-the-hash over RDP (MITRE T1550.002, Pass the Hash; T1112, Modify Registry).",
    check: [
      "DisableRestrictedAdmin: 0 means Restricted Admin mode is on. 1 means it is off.",
      "Value absent: Restricted Admin mode is off by default on most systems.",
      "Key LastWriteTime: when the Lsa key was last changed. Other Lsa values can also update it.",
    ],
    related: [
      "rdp-connections-status",
      "rdp-user-authentication-status",
      "wdigest",
      "powershell-info",
    ],
  },
  "revil-iocs": {
    answer:
      "The presence of this key is an indicator of the REvil ransomware from the July 2021 Kaseya VSA attack. The ransomware wrote its data to this key.",
    attackerUse:
      "REvil encrypted files for ransom (MITRE T1486, Data Encrypted for Impact).",
    caveats:
      "Absence of the key does not prove that the host is clean. Other REvil variants used different keys.",
    check: [
      "Wow6432Node\\BlackLivesMatter: the key itself is the indicator. Record its values.",
      "Key LastWriteTime: approximate time that the ransomware ran on the host.",
    ],
    related: ["hades-iocs", "windows-defender", "services"],
  },
  "run-group-policy": {
    answer:
      "This key lists programs that Windows starts at user logon because of a policy setting. An entry here runs for every user of the system.",
    attackerUse:
      "Attackers write here for logon persistence because analysts check it less often than the normal Run keys (MITRE T1547.001).",
    caveats:
      "An entry proves configuration, not execution. Correlate with execution artifacts to show that the program ran.",
    check: [
      "Values: each value name is a label and the data is the command line that runs at logon.",
      "Key LastWriteTime: the last time an entry was added, changed or removed.",
      "Compare the entries with the Group Policy that the domain applies. An entry that no policy explains is suspicious.",
    ],
    related: [
      "run-system",
      "run-ntuser",
      "runonce-system",
      "startup-programs",
      "services",
    ],
  },
  "run-ntuser": {
    answer:
      "This key lists programs that start each time this user logs on. It shows per-user persistence and the account that it belongs to.",
    attackerUse:
      "This is one of the most common persistence locations. A standard user can write to it without admin rights (MITRE T1547.001).",
    caveats:
      "An entry proves configuration, not execution. The program runs only when this user logs on.",
    check: [
      "Values: each value name is a label and the data is the command line that runs at logon.",
      "Key LastWriteTime: the last time an entry was added, changed or removed in this user's Run key.",
      "Look for paths in user-writable folders such as AppData, Temp or ProgramData, and for script hosts such as powershell.exe, mshta.exe, wscript.exe or rundll32.exe.",
      "StartupApproved\\Run: shows if the user disabled an entry in Task Manager.",
    ],
    related: [
      "run-system",
      "runonce-ntuser",
      "startup-programs",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  "run-system": {
    answer:
      "This key lists programs that start when any user logs on. Writing to it requires administrator rights, so a malicious entry points to elevated access.",
    attackerUse:
      "Attackers with admin rights use this key for persistence that triggers for every user (MITRE T1547.001).",
    caveats:
      "An entry proves configuration, not execution. Correlate with Prefetch, BAM or event logs to show that the program ran.",
    check: [
      "Values: each value name is a label and the data is the command line that runs at logon.",
      "WOW6432Node\\...\\Run: holds entries for 32-bit programs on 64-bit Windows. Check both keys.",
      "Key LastWriteTime: the last time an entry was added, changed or removed.",
      "StartupApproved\\Run and Run32 in the SOFTWARE hive: show if an entry was disabled in Task Manager.",
    ],
    related: [
      "run-ntuser",
      "runonce-system",
      "run-group-policy",
      "startup-programs",
      "services",
    ],
  },
  runmru: {
    answer:
      "RunMRU shows the commands that a user typed in the Run dialog (Win+R). It proves that the user typed the command and shows the order.",
    attackerUse:
      "Attackers with interactive access, for example over RDP, often use the Run dialog to start cmd, powershell, or a UNC path. Social engineering lures that tell the user to paste a command in Win+R also leave the command here (T1204).",
    caveats:
      "Only the most recent command has a time. The user can clear the list.",
    check: [
      "Values a, b, c and so on: each value holds one command. Windows adds \\1 at the end of the command.",
      "MRUList: a string of the value letters in order of use. The first letter is the most recent command.",
      "LastWriteTime of the key: the approximate time of the most recent command in MRUList.",
    ],
    related: ["typedpaths", "wordwheelquery", "userassist", "powershell-info"],
  },
  runnotification: {
    answer:
      "This per-user key is a newer Windows 11 autorun location. It is less researched than the Run keys, so review its entries with care.",
    caveats:
      "Public research on this key is limited. Confirm any finding with execution artifacts before you report it as persistence.",
    check: [
      "Values: read each value and compare it with the Run and RunOnce entries of the same user.",
      "Key LastWriteTime: the last time an entry in the key changed.",
    ],
    related: ["run-ntuser", "runonce-ntuser", "startup-programs"],
  },
  "runonce-ntuser": {
    answer:
      "This key lists programs that run one time at the next logon of this user. Windows deletes each value before it runs the command.",
    attackerUse:
      "Attackers use RunOnce for one-time execution at the next logon, and some re-add the entry each time to keep persistence (MITRE T1547.001).",
    caveats:
      "An empty key does not prove that nothing was set. The entry is gone after it runs, so look for it in older hive copies such as Volume Shadow Copies or RegBack.",
    check: [
      "Values: each value name is a label and the data is the command line.",
      "A value name that starts with ! is deleted only after the command completes. A value name that starts with * runs also in Safe Mode.",
      "Key LastWriteTime: the last time an entry was added or removed. Because Windows deletes entries at logon, a recent time can show that an entry ran.",
    ],
    related: ["run-ntuser", "runonce-system", "startup-programs", "userassist"],
  },
  "runonce-system": {
    answer:
      "This key lists programs that run one time at the next logon of any user. Installers use it to finish setup after a reboot. Writing to it requires administrator rights.",
    attackerUse:
      "Attackers with admin rights use RunOnce for one-time execution at the next logon (MITRE T1547.001).",
    caveats:
      "Windows deletes the entry when it runs, so an empty key does not prove that nothing was set.",
    check: [
      "Values: each value name is a label and the data is the command line.",
      "WOW6432Node\\...\\RunOnce: holds entries for 32-bit programs on 64-bit Windows.",
      "A value name that starts with ! is deleted only after the command completes. A value name that starts with * runs also in Safe Mode.",
      "Key LastWriteTime: the last time an entry was added or removed.",
    ],
    related: [
      "run-system",
      "runonce-ntuser",
      "services",
      "scheduled-tasks-taskcache",
    ],
  },
  "scheduled-tasks-taskcache": {
    answer:
      "TaskCache is the registry record of the scheduled tasks on the system. It shows which tasks exist, what they run, and timestamps for task activity.",
    attackerUse:
      "Attackers create scheduled tasks for persistence and remote execution (MITRE T1053.005). Some delete the SD value under Tree to hide the task from schtasks and Task Scheduler, as Microsoft documented for the Tarrask malware.",
    caveats:
      "Compare TaskCache with the XML files in C:\\Windows\\System32\\Tasks. A task in one place and not in the other needs review.",
    check: [
      "Tasks\\{GUID}: each subkey is one task. The Path value gives the task name and folder.",
      "Actions and Triggers: binary values that hold what the task runs and when it runs.",
      "DynamicInfo: a binary value that holds task timestamps, such as the last run time.",
      "Tree\\<task name>: holds the Id (the GUID in Tasks), Index and SD values. Compare Tree with Tasks to find mismatches.",
    ],
    related: [
      "services",
      "run-system",
      "runonce-system",
      "background-activity-moderator-bam",
    ],
  },
  scsi: {
    answer:
      "This key lists storage devices that Windows enumerated through the SCSI bus. Some USB drives appear here instead of under USBSTOR.",
    caveats:
      "Fast USB drives that use the UAS protocol enumerate under SCSI. A device missing from USBSTOR can be here.",
    check: [
      "Subkey names: the device type, vendor, product and revision of each device.",
      "Instance subkeys: hold FriendlyName and the device properties.",
      "Properties\\{83da6326-97a6-4088-9453-a1923f573b29}: on Windows 8 and later, 0064 is first install, 0066 is last arrival and 0067 is last removal.",
    ],
    related: ["usbstor", "usb", "mounted-devices", "device-classes"],
    relatedEvents: {
      title: "Device identifiers in failed SCSI requests",
      slugs: ["storage-classpnp/507"],
    },
  },
  services: {
    answer:
      "The Services key lists every service and driver on the system with its program path, start type and account. A new or changed service can show persistence or remote execution.",
    attackerUse:
      "Attackers create or change services for persistence and privilege escalation (T1543.003). Tools such as PsExec create a temporary service for remote execution (T1569.002). Look for an ImagePath in user folders, or with cmd.exe or powershell.exe and encoded commands.",
    caveats:
      "A service entry does not prove that the service ran. Use the System event log (event 7045 for a new service, 7036 for state changes) to confirm.",
    check: [
      "ImagePath: the program or driver that the service runs. Parameters\\ServiceDll: the DLL for services that run in svchost.exe.",
      "Start: 0 = boot, 1 = system, 2 = automatic, 3 = manual, 4 = disabled.",
      "ObjectName: the account that runs the service, for example LocalSystem.",
      "LastWriteTime of a service subkey: the approximate time when the service was created or last changed.",
    ],
    related: [
      "run-system",
      "scheduled-tasks-taskcache",
      "image-file-execution-options-injection",
      "system-event-log-providers",
      "user-access-logging-sum-db",
    ],
  },
  "shadow-rdp-sessions": {
    answer:
      "This policy value controls Remote Desktop shadowing, which lets a user view or control another user's session. Values 2 and 4 allow this without the user's consent.",
    attackerUse:
      "Attackers set shadowing without consent to watch or control a user's session in secret (MITRE T1112, Modify Registry).",
    check: [
      "Shadow: 0 disabled, 1 full control with consent, 2 full control without consent, 3 view with consent, 4 view without consent.",
      "Key LastWriteTime: when the Terminal Services policy was last changed.",
    ],
    related: [
      "rdp-connections-status",
      "rdp-user-authentication-status",
      "terminal-server-client-rdp",
    ],
  },
  "shutdown-time": {
    answer:
      "ShutdownTime records the last time Windows shut down cleanly. It helps build a timeline of when the system was off.",
    caveats:
      "Windows does not update the value after a crash or a power loss. It keeps only the last shutdown.",
    check: [
      "ShutdownTime: an 8-byte binary FILETIME (UTC).",
      "Compare it with System event log events, such as 1074 (shutdown request) and 6006 (event log stopped).",
    ],
    related: [
      "controlset-configuration",
      "system-info-current",
      "system-time-zone-information",
    ],
  },
  signal: {
    answer:
      "This value shows that the Signal desktop app was installed for this user, and where it was installed.",
    caveats:
      "The registry does not hold Signal messages or contacts. It only proves that the app was present for this user.",
    check: [
      "InstallLocation: the folder of the Signal install, normally in the user profile.",
      "Key LastWriteTime: the last change to the install entry, for example an install or update.",
    ],
    related: [
      "add-remove-programs-entries",
      "userassist",
      "background-activity-moderator-bam",
    ],
  },
  soulseek: {
    answer:
      "This Inno Setup uninstall entry shows that the Soulseek file-sharing client was installed, and which Windows account ran the installer.",
    caveats:
      "The entry shows installation only. It does not show which files were shared or downloaded.",
    check: [
      "Inno Setup: User: the Windows account name that ran the setup program.",
      "Inno Setup: Language: the language selected during setup.",
      "Key LastWriteTime: approximate install or update time.",
    ],
    related: ["add-remove-programs-entries", "userassist", "ares"],
  },
  specialaccounts: {
    answer:
      "This key hides local accounts from the logon screen. An account in this list with the value 0 is hidden, which can show a backdoor account.",
    attackerUse:
      "Attackers create an account and hide it from the logon screen (MITRE T1564.002, Hidden Users).",
    caveats:
      "Some vendor software hides its service accounts here on purpose. A hidden account still exists in the SAM.",
    check: [
      "Value name: the account name to hide or show.",
      "Value data (DWORD): 0 hides the account, 1 shows it.",
      "Key LastWriteTime: when an entry was last added or changed.",
    ],
    related: ["user-accounts-sam", "built-in-user-accounts-sam", "winlogon"],
  },
  splashtop: {
    answer:
      "These keys show that Splashtop remote access software was installed on the host. Splashtop is a legitimate tool that attackers also use for remote control.",
    attackerUse:
      "Attackers install remote access tools to keep interactive access (MITRE T1219, Remote Access Software).",
    caveats: "Session history is in Splashtop log files, not in these keys.",
    check: [
      "Services\\SplashtopRemoteService: the streamer service that accepts remote sessions. ImagePath and Start show the binary and start type.",
      "Services\\SSUService: the Splashtop software updater service.",
      "SOFTWARE WOW6432Node\\Splashtop Inc. and NTUSER Software\\Splashtop Inc.: product configuration, system-wide and per user.",
      "Uninstall\\Splashtop Software Updater: install entry. Check InstallDate and the key LastWriteTime.",
    ],
    related: [
      "services",
      "add-remove-programs-entries",
      "anydesk",
      "teamviewer",
      "remoteutilities",
    ],
  },
  "stardock-fences": {
    answer:
      "These keys show that Stardock Fences was used by this user. They record desktop shortcuts and monitor details that the program saw.",
    check: [
      "InitialSnapshot: the links on the user's desktop when Fences was installed. This can show files or programs that are now deleted.",
      "Icons: the icons Fences tracks on the desktop.",
      "Settings\\ResolutionLast and PrimaryMonitorLast: the monitor setup that was last connected.",
    ],
    related: ["desktop-iconlayouts", "add-remove-programs-entries"],
  },
  "startup-programs": {
    answer:
      "StartupApproved records the enabled or disabled state of each Run key and Startup folder entry, as set in Task Manager. It also keeps names of entries that may no longer exist in the Run keys.",
    attackerUse:
      "A value here with no matching Run key entry or Startup folder file can show persistence that was removed (MITRE T1547.001).",
    caveats:
      "The key does not record when an entry was enabled or how often it ran.",
    check: [
      "Run, Run32 and StartupFolder: each value name matches a Run key entry or a Startup folder file name.",
      "Value data: a 12-byte binary value. A first byte of 02 means enabled. An odd first byte such as 03 means disabled.",
      "When an entry is disabled, the last 8 bytes hold a FILETIME of when it was disabled.",
      "NTUSER entries are per user. SOFTWARE entries apply to all users.",
    ],
    related: ["run-ntuser", "run-system", "runonce-ntuser", "runonce-system"],
  },
  "stored-identities": {
    answer:
      "These keys list Microsoft accounts that signed in on the computer. They help tie a device to an online identity, such as an email address.",
    caveats:
      "A stored identity shows that the account signed in through Windows or an app. It does not show which Windows user profile used it.",
    check: [
      "StoredIdentities subkeys: each subkey name is the Microsoft account name, often an email address.",
      "Subkey LastWriteTime: the last update to that stored identity.",
    ],
    related: ["user-accounts-software", "user-accounts-sam", "onedrive"],
  },
  "symantec-endpoint-protection": {
    answer:
      "These values list files that Symantec Endpoint Protection put in quarantine. They show malware or tools that were on the host and were detected.",
    caveats:
      "A quarantine record shows detection, not that the file ran. Check the Symantec logs for the detection name and action.",
    check: [
      "QRecords subkeys: one record per quarantined item.",
      "FName: the file name or path of the quarantined file.",
      "Subkey LastWriteTime: approximate time of the quarantine record.",
    ],
    related: [
      "windows-defender",
      "microsoft-security-essentials",
      "appcompatcache",
    ],
  },
  sysinternals: {
    answer:
      "These keys show which Sysinternals tools were used by this user. Each tool writes EulaAccepted when the user accepts its license, usually at first run.",
    attackerUse:
      "Attackers use PsExec for lateral movement (MITRE T1569.002), ProcDump to dump LSASS (MITRE T1003.001) and SDelete to delete files (MITRE T1070.004). The -accepteula option writes this value.",
    caveats:
      "The value can be added without running the tool. It shows first use, not later runs.",
    check: [
      "Sysinternals\\<tool name>: one subkey per tool, such as PsExec, ProcDump or SDelete.",
      "EulaAccepted: 1 means the license was accepted for that tool.",
      "Subkey LastWriteTime: approximate time of the first run of the tool by this user.",
      "This key is per user, in NTUSER.DAT.",
    ],
    related: [
      "background-activity-moderator-bam",
      "userassist",
      "appcompatcache",
      "services",
    ],
  },
  "system-event-log-providers": {
    answer:
      "This key shows which event providers write to the System event log at boot. A disabled provider means that its events are not recorded.",
    attackerUse:
      "Attackers disable providers so that events such as service installations are not written (MITRE T1562.002).",
    caveats:
      "The batch file reads ControlSet001 only. Check the current control set if it differs.",
    check: [
      "Provider {GUID} subkeys: each subkey is one provider for the System log autologger.",
      "Enabled: 1 means the provider is enabled. 0 means it is disabled.",
      "Subkey LastWriteTime: approximate time the provider setting last changed.",
    ],
    related: [
      "application-event-log-providers",
      "event-logs-logging-status",
      "services",
    ],
  },
  "system-info-current": {
    answer:
      "These values identify the computer and its Windows version, build and install time. Use them to scope an investigation and to select the correct artifact rules for the version.",
    caveats:
      "ReleaseID shows 2009 on Windows 10 21H1 and later. Use DisplayVersion on those systems.",
    check: [
      "ComputerName (SYSTEM): the host name of the computer.",
      "ProductName, EditionID, DisplayVersion, CurrentBuild and UBR: the Windows edition and exact build. A CurrentBuild of 22000 or higher is Windows 11, even when ProductName says Windows 10.",
      "InstallDate: a Unix epoch time (seconds since 1970, UTC). InstallTime: a FILETIME (UTC). Both change after a feature update, so they can show the last upgrade, not the first install.",
      "ProductType: WinNT = workstation, ServerNT = server, LanmanNT = domain controller. RegisteredOwner and RegisteredOrganization: the names entered at setup.",
    ],
    related: [
      "system-info-historical",
      "system-time-zone-information",
      "processor-information",
      "windows-os-language",
      "controlset-configuration",
    ],
  },
  "system-info-historical": {
    answer:
      'Each "Source OS" subkey is a snapshot of the previous Windows version, saved when a feature update upgraded the system. It shows the original install date, older builds, and the earlier registered owner.',
    caveats:
      "The current InstallDate in the SOFTWARE hive shows the date of the last feature update, not the first install. Use these historical subkeys for the original install date. ReleaseID shows 2009 on Windows 10 21H1 and later.",
    check: [
      "Source OS (Updated on <date>) subkeys: Windows creates one subkey for each in-place upgrade. The date in the key name is the upgrade time.",
      "InstallDate: Unix epoch seconds (REG_DWORD). InstallTime: FILETIME (REG_QWORD). The oldest subkey holds the closest value to the first install.",
      "ProductName, EditionID, CurrentBuild, UBR, DisplayVersion: the OS name, edition and build before each upgrade.",
      "RegisteredOwner and RegisteredOrganization: the names entered at setup. A change between snapshots can show a reinstall or a moved image.",
    ],
    related: ["system-info-current", "shutdown-time"],
  },
  "system-time-zone-information": {
    answer:
      "This key shows the time zone that the system uses now. You need it to convert local times in logs and documents, and to compare them with UTC timestamps in the registry and NTFS.",
    caveats:
      "This key shows the setting at collection time only. A user or attacker can change the time zone, so it does not prove the zone that was in effect at an earlier date. Registry and NTFS timestamps are stored in UTC and do not depend on this setting.",
    check: [
      'TimeZoneKeyName: the name of the configured time zone, for example "W. Europe Standard Time".',
      "Bias: minutes to add to local time to get UTC (REG_DWORD, signed). ActiveTimeBias: the bias in effect when the hive was last written, including daylight saving.",
      "StandardName, DaylightName, StandardBias, DaylightBias: names and offsets for standard and daylight time.",
      "Read the key in the ControlSet that the Select key marks as Current.",
    ],
    related: ["controlset-configuration", "system-info-current"],
    relatedEvents: {
      title: "Manual clock changes",
      slugs: ["datetimecontrolpanel/20000"],
    },
  },
  teamviewer: {
    answer:
      "These keys show that TeamViewer was installed and which TeamViewer account was linked to it. They help tie remote access to a person or an account.",
    attackerUse:
      "Attackers install TeamViewer or set an unattended password to keep remote access (MITRE T1219, Remote Access Software).",
    caveats:
      "Connection history is in TeamViewer log files such as Connections_incoming.txt, not in these keys.",
    check: [
      "BuddyLoginName and BuddyDisplayName (NTUSER): the TeamViewer account email and display name of the user.",
      "Meeting_UserName (NTUSER): the Windows user name of the logged-in user.",
      "OwningManagerAccountName (SOFTWARE): the TeamViewer account that manages this device.",
      "PermanentPasswordDate (SOFTWARE): when the unattended access password was last set. A recent change can show set-up for remote access.",
      "Services\\TeamViewer: the service entry that allows unattended access.",
    ],
    related: [
      "services",
      "add-remove-programs-entries",
      "anydesk",
      "splashtop",
      "logmein",
    ],
  },
  "terminal-server-client-rdp": {
    answer:
      "Terminal Server Client records the systems that this user connected to with the Remote Desktop client (mstsc.exe). It shows outbound RDP and the user names used.",
    attackerUse:
      "Outbound RDP from a compromised account shows lateral movement (T1021.001). Look for internal servers that the user does not normally manage.",
    caveats:
      "It records only the built-in Remote Desktop client. A user can clear the entries, as Microsoft documents.",
    check: [
      "Default: values MRU0 to MRU9 hold the recent host names or IP addresses. MRU0 is the most recent.",
      "Servers\\<host>: one subkey per system the user connected to.",
      "UsernameHint: in each Servers subkey, the user name used to connect.",
      "Servers\\<host> LastWriteTime: about the last connection to that host, or the last change of its settings.",
    ],
    related: [
      "rdp-connections-status",
      "network-drive-mru",
      "putty",
      "mobaxterm-sessions",
      "jumplistdata",
    ],
  },
  tightvnc: {
    answer:
      "These keys show that TightVNC Server was installed or configured. The server lets remote users view and control the desktop.",
    attackerUse:
      "Attackers install VNC servers for remote control of the host (MITRE T1219, Remote Access Software; T1021.005, VNC).",
    caveats:
      "The server keys show configuration only. They do not record who connected.",
    check: [
      "Services\\tvnserver: the TightVNC service. ImagePath and Start show the binary and start type.",
      "Software\\TightVNC\\Server: server settings such as listening port and password values.",
      "Key LastWriteTime: the last change to the server settings.",
    ],
    related: [
      "services",
      "vnc-viewer",
      "add-remove-programs-entries",
      "firewall-rules",
    ],
  },
  "total-commander": {
    answer:
      "This key shows that Total Commander, a file manager, was installed on the host.",
    caveats:
      "Total Commander keeps most settings and history in its wincmd.ini file, not in the registry.",
    check: [
      "Ghisler\\Total Commander: install details such as the install folder and the path to the settings file.",
      "Key LastWriteTime: approximate install or update time.",
    ],
    related: ["add-remove-programs-entries", "userassist"],
  },
  "trim-status": {
    answer:
      "This value shows whether Windows sends TRIM commands to SSDs. It tells you if deleted file data is likely to be gone from the disk, which sets your expectations for file carving and recovery.",
    caveats:
      "With TRIM enabled on an SSD, the drive can erase the blocks of deleted files soon after deletion, so carving often recovers little. The setting has no effect on hard disks that do not support TRIM.",
    check: [
      "DisableDeleteNotification: 0 means TRIM is enabled. 1 means TRIM is disabled.",
      'On a live system, "fsutil behavior query DisableDeleteNotify" shows the same setting.',
    ],
    related: ["vss", "ntfs-lastaccess-timestamp-status"],
  },
  typedpaths: {
    answer:
      "TypedPaths lists paths that a user typed or pasted into the File Explorer address bar. It shows folders and network shares the user went to on purpose.",
    attackerUse:
      "Typed admin shares or remote paths can show manual lateral movement or data staging (T1021.002).",
    check: [
      "url1 to url25: the typed paths as strings. url1 is the most recent.",
      "Key LastWriteTime: the time the url1 entry was typed.",
      "Look for UNC paths such as \\\\server\\share and admin shares such as C$.",
    ],
    related: [
      "typedurls",
      "wordwheelquery",
      "runmru",
      "network-drive-mru",
      "recentdocs",
    ],
  },
  typedurls: {
    answer:
      "TypedURLs lists addresses that a user typed into the Internet Explorer or legacy Edge address bar. It shows sites and paths the user went to on purpose.",
    caveats:
      "Chrome and the Chromium-based Edge do not use this key. Their history is in the browser profile.",
    check: [
      "url1 to url25: the typed addresses. url1 is the most recent.",
      "TypedURLsTime: on Windows 8 and later, a value with the same name holds a FILETIME for each url entry.",
      "Key LastWriteTime: the time the url1 entry was typed.",
      "Local and UNC paths typed in the browser can also show here.",
    ],
    related: ["typedpaths", "internet-explorer", "wordwheelquery", "runmru"],
  },
  usb: {
    answer:
      "This key lists every USB device that was connected to the system, by vendor ID (VID) and product ID (PID). It includes devices that are not storage, such as phones and keyboards.",
    attackerUse:
      "An unknown USB storage or network device can show data theft or an implant (MITRE T1052.001, T1200).",
    caveats:
      "The key proves that a device was connected. It does not show which files were copied or which user connected it.",
    check: [
      "Subkey names: VID_xxxx&PID_yyyy identifies the vendor and product. Look up the IDs in a public USB ID list.",
      "Instance subkeys: the device serial number. Match it with the serial number in USBSTOR.",
      "Properties\\{83da6326-97a6-4088-9453-a1923f573b29}: on Windows 8 and later, 0064 is first install, 0066 is last arrival and 0067 is last removal.",
    ],
    related: [
      "usbstor",
      "mounted-devices",
      "mountpoints2",
      "windows-portable-devices",
      "device-classes",
    ],
    relatedEvents: {
      title: "USB device instance IDs",
      slugs: ["driverframeworks-usermode/2100"],
    },
  },
  usbstor: {
    answer:
      "USBSTOR lists USB storage devices that were connected to the system, with vendor, product and serial number. It is the main registry source to show that a USB drive was used.",
    attackerUse:
      "A USB drive connected near the time of an incident can show data theft (MITRE T1052.001).",
    caveats:
      "USBSTOR does not tell which user connected the device. Use MountPoints2 for the user. Some drives appear under SCSI instead.",
    check: [
      "Disk&Ven_&Prod_&Rev_ subkeys: the vendor, product and revision of each device.",
      "Serial number subkeys: if the second character is &, Windows generated the serial number and it is unique only on this system.",
      "FriendlyName: the device name that the user saw.",
      "Properties\\{83da6326-97a6-4088-9453-a1923f573b29}: on Windows 8 and later, 0064 is first install, 0066 is last arrival and 0067 is last removal.",
    ],
    related: [
      "usb",
      "mounted-devices",
      "mountpoints2",
      "windows-portable-devices",
      "volume-info-cache",
    ],
  },
  "user-access-logging-sum-db": {
    answer:
      "This value controls how often User Access Logging (UAL) writes to its databases on Windows Server. UAL records which users and client IP addresses accessed server roles, so this interval tells you how fresh the data in the SUM databases is.",
    caveats:
      "User Access Logging is a Windows Server feature. It is not present on Windows client versions. Recent activity that is not yet flushed can be missing from the databases.",
    check: [
      "PollingInterval: the write interval in milliseconds. The default is 24 hours. A value of 60000 means 60 seconds.",
      "The UAL databases are in C:\\Windows\\System32\\LogFiles\\Sum. Collect them with the SYSTEM hive.",
    ],
    related: ["services"],
  },
  "user-account-control-uac": {
    answer:
      "These values show the User Account Control (UAC) settings of the host. A weak setting, such as UAC off or no consent prompt for admins, can show tampering.",
    attackerUse:
      "Attackers weaken UAC so that their tools elevate without a prompt (MITRE T1548.002, Bypass User Account Control).",
    caveats:
      "A change to EnableLUA takes effect only after a restart. Group Policy can also set these values.",
    check: [
      "EnableLUA: 0 means UAC is off. 1 is the default.",
      "ConsentPromptBehaviorAdmin: 0 means admins elevate with no prompt. 5 is the default.",
      "ConsentPromptBehaviorUser: 0 means elevation requests from standard users are denied.",
      "FilterAdministratorToken: 1 applies Admin Approval Mode to the built-in Administrator.",
      "PromptOnSecureDesktop: 0 means the prompt does not use the secure desktop.",
    ],
    related: [
      "windows-defender",
      "windows-smartscreen",
      "image-file-execution-options-injection",
    ],
  },
  "user-accounts-sam": {
    answer:
      "The SAM hive lists the local user accounts on the system. It records when each account last logged on, when its password changed, and how many times it logged on.",
    attackerUse:
      "Attackers create local accounts to keep access (T1136.001). A new Names subkey with a recent LastWriteTime, or a new account in the Administrators group, is a lead.",
    caveats:
      "The SAM holds local accounts only. Domain accounts that log on to the system do not appear here.",
    check: [
      "Users\\<RID>: one subkey per account, named by the relative ID (RID) in hex. RID 000001F4 (500) is the built-in Administrator.",
      "F value: binary data that holds the last logon time, last password change, account expiry and last failed logon as FILETIME values, plus the logon count and account flags such as disabled.",
      "V value: binary data that holds the user name, full name, comment and password hash data.",
      "Users\\Names\\<user name>: maps each name to its RID. The LastWriteTime of this subkey is commonly used as the account creation time.",
    ],
    related: [
      "user-accounts-software",
      "built-in-user-accounts-sam",
      "specialaccounts",
      "user-accounts-security",
    ],
  },
  "user-accounts-security": {
    answer:
      "Policy\\Accounts in the SECURITY hive lists the security identifiers (SIDs) that have local user rights or privileges assigned. It shows which accounts and groups the local security policy grants special rights to.",
    caveats:
      "This key shows that rights exist for a SID. It does not show when the account logged on or what it did.",
    check: [
      "Policy\\Accounts\\<SID>: one subkey per account or group with assigned rights. Compare the SIDs with the Microsoft list of well-known SIDs.",
      "Look for SIDs that are not well-known accounts or groups. Resolve them with the SAM hive or the ProfileList key.",
      "Key LastWriteTime: the last time the rights for that SID changed.",
    ],
    related: [
      "user-accounts-sam",
      "user-accounts-software",
      "built-in-user-accounts-sam",
    ],
  },
  "user-accounts-software": {
    answer:
      "ProfileList links each SID to its user profile folder. It shows which local and domain accounts had a profile created on the system, which usually means an interactive logon.",
    caveats:
      "An account that only logged on over the network, for example to a file share, does not get a profile. Deleted profiles can leave no subkey here.",
    check: [
      "ProfileList\\<SID>: one subkey per profile. The SID tells local accounts (machine SID) from domain accounts (domain SID).",
      "ProfileImagePath: the profile folder, for example C:\\Users\\<name>. The folder name usually gives the user name.",
      "LocalProfileLoadTimeLow and LocalProfileLoadTimeHigh: two DWORDs that together form a FILETIME of the last profile load, when present.",
      "A subkey that ends in .bak shows a profile that Windows could not load correctly and replaced with a temporary profile.",
    ],
    related: ["user-accounts-sam", "user-accounts-security", "logonstats"],
  },
  "user-shell-folders": {
    answer:
      "User Shell Folders shows where each special folder of the user points, for example Desktop, Documents and Startup. It shows folder redirection to OneDrive or a network share.",
    attackerUse:
      "An attacker can point the Startup value to a folder they control, so programs in it run at logon (T1547.001).",
    check: [
      "Values such as Desktop, Personal (Documents), Startup and AppData: REG_EXPAND_SZ paths, often with %USERPROFILE%.",
      "Paths on a network share or in a OneDrive folder show redirection.",
      "Key LastWriteTime: the last time a folder location changed.",
    ],
    related: [
      "startup-programs",
      "onedrive",
      "cloud-related-folders",
      "run-ntuser",
    ],
  },
  userassist: {
    answer:
      "UserAssist shows GUI programs and shortcuts that a user started from Explorer, with a run count and a last run time. It is a per-user record of execution.",
    attackerUse:
      "UserAssist shows tools that an attacker started by hand in an interactive session, such as over RDP. It ties the tool to the user profile that ran it.",
    caveats:
      "UserAssist records only programs started through the Explorer shell. Programs started from the command line or by services do not appear.",
    check: [
      "Value names: ROT13-encoded program paths or shortcut names. Decode them before you search.",
      "{CEBFF5CD-...} subkey: executable files. {F4E57C4B-...} subkey: shortcut (.lnk) files.",
      "Value data (Windows 7 and later): run count, focus count, focus time, and the last run time as a FILETIME (UTC).",
      "Paths often start with a known folder GUID, for example {1AC14E77-...} for System32. Map the GUID to the folder.",
    ],
    related: [
      "background-activity-moderator-bam",
      "appcompatcache",
      "muicache-vista",
      "recentapps",
      "runmru",
    ],
    relatedEvents: {
      title: "Process paths in Win32k events",
      slugs: ["win32k/260"],
    },
  },
  "virtual-memory-pagefile-encryption-status": {
    answer:
      "This value shows whether NTFS encrypts the page file. It tells you if pagefile.sys from a disk image can give you memory content such as strings, URLs and command fragments.",
    caveats:
      "When encryption is on, the key is lost at shutdown, so pagefile.sys from a powered-off image cannot be read. A live memory capture is not affected.",
    check: [
      "NtfsEncryptPagingFile: 0 means the page file is not encrypted. 1 means it is encrypted.",
      'On a live system, "fsutil behavior query EncryptPagingFile" shows the same setting.',
    ],
    related: [
      "clear-page-file-at-shutdown-status",
      "ntfs-file-encryption-status",
    ],
  },
  "visualstudio-filemrulist": {
    answer:
      "FileMRUList lists files that the user recently opened in Visual Studio. It shows that the user ran Visual Studio and which source files they worked on.",
    check: [
      "Software\\Microsoft\\VisualStudio\\<version>\\FileMRUList: the version subkey shows which Visual Studio release was used.",
      "Values: the recent file paths.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: [
      "visualstudio-mruitems",
      "visualstudio-mrusettings",
      "recent-file-list",
    ],
  },
  "visualstudio-mruitems": {
    answer:
      "MRUItems lists projects, solutions and files that the user recently opened in Visual Studio. It shows that the user ran Visual Studio and what they worked on.",
    check: [
      "MRUItems\\<GUID>\\Items: each GUID subkey is one recent list. The values hold the paths.",
      "Key LastWriteTime: the last time that list changed.",
    ],
    related: ["visualstudio-filemrulist", "visualstudio-mrusettings"],
  },
  "visualstudio-mrusettings": {
    answer:
      "This key lists the folders where the user created new Visual Studio projects. It shows where the user saved new code.",
    check: [
      "NewProjectDialog\\MRUSettingsLocalProjectLocationEntries: values hold the folder paths from the New Project dialog.",
      "Key LastWriteTime: the last time the list changed.",
    ],
    related: ["visualstudio-filemrulist", "visualstudio-mruitems"],
  },
  "vnc-viewer": {
    answer:
      "This key shows that this user ran the RealVNC Viewer client. Its values can list VNC servers that the user connected to.",
    attackerUse:
      "An attacker can use a VNC client to move to other hosts (MITRE T1021.005, VNC).",
    check: [
      "Software\\RealVNC\\vncviewer: viewer settings and, when present, recently used server addresses.",
      "Key LastWriteTime: the last time the viewer saved its settings, often near the last use.",
    ],
    related: ["tightvnc", "terminal-server-client-rdp", "putty", "userassist"],
  },
  "volume-info-cache": {
    answer:
      "Windows Search keeps a record of volumes by drive letter, with the volume label and drive type. It can show the label of a removable drive that was mounted.",
    caveats:
      "Each drive letter keeps only the last volume that used it. Older volumes with the same letter are overwritten.",
    check: [
      "Subkey names: the drive letter of each volume.",
      "VolumeLabel: the label of the volume when Windows saw it.",
      "DriveType: 2 = Removable, 3 = Fixed, 4 = Network, 5 = Optical, 6 = RAM disk, 0 = Unknown.",
      "Subkey LastWriteTime: approximate last time Windows updated the record for that drive letter.",
    ],
    related: [
      "mounted-devices",
      "usbstor",
      "windows-portable-devices",
      "mountpoints2",
    ],
  },
  vss: {
    answer:
      "The BackupRestore keys list files and registry keys that Windows excludes from shadow copies and backups. They show what a shadow copy or backup of this system will not contain.",
    attackerUse:
      "An entry added for attacker files or for evidence folders can keep them out of shadow copies.",
    check: [
      "FilesNotToSnapshot: files that Windows deletes from a new shadow copy. Each value is REG_MULTI_SZ of paths, with wildcards and /s for subfolders.",
      "FilesNotToBackup: files and folders that backup programs must not back up or restore.",
      "KeysNotToRestore: registry keys and values that backup programs must not restore.",
      "Compare the entries with a clean system. Windows and installed programs add default entries such as the page file.",
    ],
    related: ["controlset-configuration", "services"],
  },
  wdigest: {
    answer:
      "These values show whether WDigest stores cleartext passwords in LSASS memory. UseLogonCredential set to 1 lets tools such as Mimikatz read passwords of users who log on after the change.",
    attackerUse:
      "Attackers turn on WDigest and then dump LSASS to get passwords (MITRE T1112, Modify Registry; T1003.001, LSASS Memory).",
    caveats:
      "Older systems without the KB2871997 update store WDigest credentials by default.",
    check: [
      "UseLogonCredential: 1 means cleartext credentials are kept in memory. 0 means they are not.",
      "Value absent on Windows 8.1, Server 2012 R2 and later: the default is off. The presence of the value on these versions is suspicious unless it is expected.",
      "Negotiate: a related WDigest setting. Review it with UseLogonCredential.",
      "Key LastWriteTime: when the setting was last changed.",
    ],
    related: [
      "restricted-admin-status",
      "user-account-control-uac",
      "windows-defender",
    ],
  },
  webcam: {
    answer:
      "This key shows which applications used the webcam and when. It records the start and stop time of the last use for each application.",
    attackerUse:
      "An unknown executable under NonPackaged can show malware or a remote access tool that captured video (MITRE T1125).",
    caveats:
      "Only the last use per application is kept. Earlier sessions are overwritten. The same data exists per user in NTUSER.DAT.",
    check: [
      "LastUsedTimeStart and LastUsedTimeStop: FILETIME values for the last webcam use by an application.",
      "NonPackaged subkey: holds desktop applications. The subkey name is the executable path with # in place of \\.",
      "Packaged subkeys: hold Store applications by package name.",
      "Value: Allow or Deny shows the permission setting.",
    ],
    related: ["microphone", "consentstore-global", "consentstore-user"],
  },
  "windows-10-timeline-status": {
    answer:
      "These values show whether a policy turned the Windows Timeline (activity history) on or off. This tells you if you can expect user activity records in ActivitiesCache.db.",
    caveats:
      "Activity history is stored per user in %LOCALAPPDATA%\\ConnectedDevicesPlatform\\<id>\\ActivitiesCache.db. Windows 11 removed the Timeline view, so this artifact is mainly useful on Windows 10.",
    check: [
      "Policies\\Microsoft\\Windows\\System\\EnableActivityFeed: 0 means a Group Policy disabled the activity feed. 1 means it is enabled.",
      "PolicyManager\\default\\Privacy\\EnableActivityFeed\\value: the same setting applied through MDM or the policy manager.",
      "If no value is present, the Windows default applies.",
    ],
    related: ["clipboard-history-status", "recentapps", "userassist"],
  },
  "windows-app-list": {
    answer:
      "This key lists the Windows Store (packaged) applications registered for this user. It shows which modern apps were installed.",
    caveats:
      "Desktop (Win32) programs do not appear here. Use the Uninstall and Products keys for them.",
    check: [
      "Repository\\Packages: each subkey is a package full name with publisher, version and architecture.",
      "Subkey LastWriteTime: approximate time the package was registered for this user.",
      "This key is per user, in UsrClass.dat.",
    ],
    related: ["add-remove-programs-entries", "products", "recentapps"],
    relatedEvents: {
      title: "AppLocker decisions for packaged apps",
      slugs: ["applocker-packaged-app-execution/8020"],
    },
  },
  "windows-boot-volume": {
    answer:
      "This value identifies the partition that holds the Windows boot files. It helps you match the boot partition to the volumes in a disk image.",
    check: [
      "SystemPartition: an NT device path such as \\Device\\HarddiskVolume1. In Microsoft terms, the system partition holds the boot manager, and the boot partition holds the Windows folder.",
      "Compare the volume number with the MountedDevices key and the partition table of the image.",
    ],
    related: ["mounted-devices", "volume-info-cache", "system-info-current"],
  },
  "windows-defender": {
    answer:
      "These values show the Microsoft Defender protection settings and exclusions. They show whether someone turned protection off or excluded attacker files from scans.",
    attackerUse:
      "Attackers turn off Defender features or add exclusions before they run tools (MITRE T1562.001, Disable or Modify Tools).",
    caveats:
      "Tamper Protection blocks many of these changes on current Windows 10 and 11. Some changes then appear only in the Policies key or fail.",
    check: [
      "Real-Time Protection values (DisableRealtimeMonitoring, DisableBehaviorMonitoring, DisableIOAVProtection, DisableScriptScanning): 1 means that protection is off.",
      "Features\\TamperProtection: 5 means on, 4 means off.",
      "Exclusions subkeys (Paths, Extensions, Processes) and the Policies copy: items Defender does not scan. Unusual paths, such as user temp folders, are suspicious.",
      "Threats\\ThreatSeverityDefaultAction: 6 (Allow) or 9 (NoAction) means detections are not acted on.",
      "Policies\\Microsoft\\Windows Defender: values set by policy or by an attacker that imitates policy. These override local settings.",
    ],
    related: [
      "windows-defender-status",
      "windows-smartscreen",
      "microsoft-security-essentials",
      "user-account-control-uac",
    ],
  },
  "windows-defender-status": {
    answer:
      "These values show whether Microsoft Defender antivirus was turned off through the registry or Group Policy.",
    attackerUse:
      "Attackers set these values to turn off Defender before they run ransomware or other tools (MITRE T1562.001, Disable or Modify Tools).",
    caveats:
      "Current Defender versions ignore DisableAntiSpyware, and Tamper Protection can block the change. The value can still show an attempt.",
    check: [
      "DisableAntiSpyware: 1 means Defender is turned off.",
      "DisableAntiVirus: 1 means the antivirus part is turned off.",
      "Policies\\Microsoft\\Windows Defender copy: policy values override the local ones.",
      "Key LastWriteTime: when the setting was last changed.",
    ],
    related: [
      "windows-defender",
      "microsoft-security-essentials",
      "windows-smartscreen",
    ],
  },
  "windows-os-language": {
    answer:
      "This value shows the language that Windows was installed with. It helps you read localized folder names, log text and user interface strings in the image.",
    caveats:
      "This is the installation language. The display language and regional formats of each user are stored separately in that user's NTUSER.DAT.",
    check: [
      "InstallLanguage: a hexadecimal language ID (LCID) as a string. 0409 is English (United States), 0407 is German (Germany), 040C is French (France).",
      "Read the value in the ControlSet that the Select key marks as Current.",
    ],
    related: ["system-info-current", "system-time-zone-information"],
  },
  "windows-portable-devices": {
    answer:
      "This key lists portable devices, such as USB drives, phones and cameras, that were connected to the system. It often keeps the volume label that the user saw.",
    attackerUse:
      "A phone or camera that connected through MTP can be a path to move files off the system, and it does not appear in USBSTOR (MITRE T1052.001).",
    caveats:
      "The key proves that a device was connected. It does not show which user connected it or which files were copied.",
    check: [
      "Devices subkeys: the subkey name contains the device path with vendor, product and serial number.",
      "FriendlyName: the name or volume label shown to the user in Explorer.",
      "Subkey LastWriteTime: approximate time the device entry was last updated.",
    ],
    related: [
      "usbstor",
      "usb",
      "mounted-devices",
      "volume-info-cache",
      "bluetooth-devices",
    ],
  },
  "windows-smartscreen": {
    answer:
      "These values show the SmartScreen settings for Windows, Internet Explorer and Edge. SmartScreen set to off removes a warning on downloaded and unknown programs.",
    attackerUse:
      "Attackers turn off SmartScreen so that their payloads run without a warning (MITRE T1562.001, Disable or Modify Tools).",
    check: [
      "EnableSmartScreen (policy): 0 means SmartScreen for apps and files is off.",
      "SmartScreenEnabled (Explorer): Off means SmartScreen for apps and files is off.",
      "Edge SmartScreenEnabled and SmartScreenPuaEnabled: 0 means Edge protection is off.",
      "Internet Explorer PhishingFilter EnabledV8 and EnabledV9: 0 means the filter is off for that browser.",
      "Policies values override user and local values.",
    ],
    related: [
      "windows-defender",
      "windows-defender-status",
      "user-account-control-uac",
    ],
  },
  winlogon: {
    answer:
      "The Winlogon key shows the last account that logged on interactively and the automatic logon settings. When automatic logon is configured, it can also hold a plaintext password.",
    attackerUse:
      "Attackers read DefaultPassword to collect credentials (MITRE T1552.002, Credentials in Registry). Attackers can also set automatic logon to keep access after a reboot.",
    caveats:
      "Windows can store the automatic logon password as an LSA secret instead of DefaultPassword. An empty DefaultPassword does not prove that automatic logon has no stored password.",
    check: [
      "LastUsedUsername: the name of the last user that logged on at the console.",
      "AutoAdminLogon: 1 means Windows logs on automatically at boot. 0 means it does not. Note that AutoAdminLogon is a REG_SZ string, not a number.",
      "DefaultUserName and DefaultPassword: the account and the plaintext password that automatic logon uses. DefaultPassword is readable by any user who can read the SOFTWARE hive.",
      "AutoLogonSID: the SID of the account that is set to log on automatically.",
      "Key LastWriteTime: the last change to any Winlogon value, which includes logon activity and configuration changes.",
    ],
    related: [
      "winlogon-shell",
      "winlogon-userinit",
      "logonui",
      "logonbanner",
      "specialaccounts",
      "user-accounts-sam",
    ],
  },
  "winlogon-shell": {
    answer:
      "This value sets the shell that Winlogon starts at logon. Anything other than explorer.exe can show persistence.",
    attackerUse:
      "Attackers add a program to the Shell value so that it runs at each logon (MITRE T1547.004, Winlogon Helper DLL).",
    caveats:
      "Kiosk and shell replacement products set a different shell on purpose.",
    check: [
      "Shell (SOFTWARE): the system-wide shell. Normally explorer.exe.",
      "Shell (NTUSER): a per-user shell for that user. This value is normally absent.",
      "WOW6432Node copy: check it too, as attackers can use it.",
      "Key LastWriteTime: when the Winlogon key was last changed. Other Winlogon values can also update it.",
    ],
    related: [
      "winlogon",
      "winlogon-userinit",
      "run-ntuser",
      "run-system",
      "startup-programs",
    ],
  },
  "winlogon-userinit": {
    answer:
      "This value lists the programs that Winlogon starts at logon. Normally it holds only the path to userinit.exe followed by a comma.",
    attackerUse:
      "Attackers append a program to Userinit so that it runs at each logon (MITRE T1547.004, Winlogon Helper DLL).",
    check: [
      "Userinit (SOFTWARE): normally C:\\Windows\\system32\\userinit.exe, with a trailing comma. Any extra program after the comma is suspicious.",
      "Userinit (NTUSER) and the WOW6432Node copy: these are normally absent. Check them for added programs.",
      "Key LastWriteTime: when the Winlogon key was last changed. Other Winlogon values can also update it.",
    ],
    related: [
      "winlogon",
      "winlogon-shell",
      "run-ntuser",
      "run-system",
      "startup-programs",
    ],
  },
  winmerge: {
    answer:
      "This key shows that this user ran WinMerge, a file and folder compare tool. It can hold paths of files and folders that the user compared.",
    check: [
      "Software\\Thingamahoochie\\WinMerge: settings and recently used paths.",
      "Key LastWriteTime: the last time WinMerge saved its settings.",
    ],
    related: ["userassist", "recentdocs", "opensavepidlmru"],
  },
  winrar: {
    answer:
      "These keys show which archives this user opened or created with WinRAR, and where the user extracted files. This can show data staging before exfiltration.",
    attackerUse:
      "Attackers compress collected data before they steal it (MITRE T1560.001, Archive via Utility).",
    caveats: "Command-line use of rar.exe does not always update these lists.",
    check: [
      "ArcHistory: full paths of archives that the user opened.",
      "DialogEditHistory\\ArcName: archive names that the user typed when creating archives.",
      "DialogEditHistory\\ExtrPath: folders that the user extracted files to.",
      "Key LastWriteTime: the time of the most recent entry in that list.",
    ],
    related: ["7-zip", "recentdocs", "opensavepidlmru", "userassist"],
  },
  winscp: {
    answer:
      "These keys show that WinSCP was used and which SFTP, SCP or FTP servers were saved or used. They can show data transfer to an outside server.",
    attackerUse:
      "Attackers use WinSCP to copy stolen data to servers they control (MITRE T1048, Exfiltration Over Alternative Protocol).",
    caveats:
      "WinSCP can store its settings in WinSCP.ini instead of the registry. The portable version often does this.",
    check: [
      "Sessions subkeys: saved sessions with HostName, PortNumber and UserName.",
      "Password in a saved session: stored with a weak obfuscation that tools can reverse.",
      "Configuration subkeys: settings and history such as recent remote and local paths.",
      "Key LastWriteTime on a session subkey: the last time that session was saved.",
    ],
    related: ["filezilla", "putty", "mobaxterm-sessions", "userassist"],
  },
  wordwheelquery: {
    answer:
      "WordWheelQuery lists the search terms that a user typed into the File Explorer search box. It shows what files or topics the user looked for.",
    attackerUse:
      "Searches for terms such as password, vpn or confidential can show an attacker or insider looking for data (T1083).",
    check: [
      "Numbered values: the search terms as Unicode strings.",
      "MRUListEx: a binary list of the value numbers, most recent first.",
      "Key LastWriteTime: the time of the most recent search.",
    ],
    related: ["typedpaths", "recentdocs", "typedurls", "recentfind"],
  },
};

export function getRegistryInsight(slug: string): RegistryInsight | undefined {
  return INSIGHTS[slug];
}
