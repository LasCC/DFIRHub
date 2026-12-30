export const ARTIFACT_DESCRIPTIONS: Partial<Record<string, string>> = {
  "360securebrowser":
    "Find 360 Secure Browser history, bookmarks, cookies and session files in %AppData%\\360se6\\User Data. Check the files in each user profile with PowerShell.",
  aicodingagents:
    "Find Claude Code, OpenAI Codex and GitHub Copilot session files, prompts and settings on Windows with the AICodingAgents KAPE collection.",
  antivirus:
    "Find Windows Defender logs, Sophos logs and CrowdStrike quarantine files in the Antivirus KAPE collection. Review the included artifacts and file paths.",
  cline:
    "Compare ui_messages.json and api_conversation_history.json in the same Cline task folder. The UI can retain approvals missing from the model history.",
  edge: "Locate legacy Edge data in the Microsoft.MicrosoftEdge_8wekyb3d8bbwe package folder. Check the separate Edge Chromium target for newer profiles.",
  edgechromium:
    "Check %LocalAppData%\\Microsoft\\Edge\\User Data for Chromium-based Edge history, downloads, bookmarks and cookies. Match each file to its browser profile.",
  kakaotalk:
    "Check the chat_data and Contacts folders under %LocalAppData%\\Kakao\\KakaoTalk\\users for encrypted KakaoTalk databases matching *.edb*.",
  kapetriage:
    "Review the Windows event logs, registry hives, scheduled tasks and file system metadata that the KapeTriage collection gathers for incident response.",
  microsoftcopilot:
    "Check AppxManifest.xml for the Microsoft Copilot consumer app's package identity, version and declared executables on Windows.",
  mssqlerrorlog:
    "Look for ERRORLOG and ERRORLOG.* in each SQL Server instance's MSSQL\\LOG folder. Keep the instance path when comparing logs.",
  packagemanagers:
    "Review the Chocolatey files and folders included in the PackageManagers KAPE collection for Windows.",
  sans_triage:
    "Use the SANS Triage KAPE collection to gather Windows event logs, registry hives and browser history. Review file paths and PowerShell scripts.",
  signal:
    "Locate Signal Desktop's db.sqlite in %AppData%\\Signal\\sql and config.json in %AppData%\\Signal. Check the same profile for logs and attachments.",
  splashtop:
    "Match Splashtop Streamer events with the server and gateway logs to check when remote sessions started and ended.",
  sshtunnelcommandartifacts:
    "Check PowerShell, Bash and Zsh histories, scripts and SSH client files on Windows for commands that could have opened an SSH tunnel.",
  teamviewerlogs:
    "Compare TeamViewer connections*.txt files with TeamViewer*_Logfile* under the installation and user profile folders to trace remote sessions.",
  ultraviewer:
    "Compare UltraViewerService_log.txt and ConnectionLog.Log with the user's %AppData%\\UltraViewer folder to investigate remote access.",
  virtualboxlogs:
    "Search C:\\ for VBox.log, VBox.log.* and VBoxHardening.log. Compare the current VirtualBox log with older copies to trace virtual machine activity.",
  vizor:
    "Check C:\\ for VIZOR client configuration files matching LUCLIENT.INI, LUCLIENT.MOD, winchk.dat or luhboot.bat.",
  windowsfirewall:
    "Look for pfirewall.* under %SystemRoot%\\System32\\LogFiles\\Firewall. Check which connections Windows Firewall logged as allowed or dropped.",
  windowsserverdnsanddhcp:
    "Check netlogon.* under %SystemRoot%\\System32\\config and the dns and dhcp folders under System32 for Windows Server logs.",
  zed: "Find Zed agent threads in %LocalAppData%\\Zed\\threads\\threads.db. Check parent IDs and folder paths to distinguish child threads from separate projects.",
};
