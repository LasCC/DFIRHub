import type { EventLogEvent } from "./eventlogs";
import { collapseWhitespace, TRAILING_PUNCTUATION_PATTERN } from "./seo";

// Some map titles repeat the channel, combine providers or quote the whole
// event message. Use one short label across headings, search and social cards.
const EVENT_TITLES: Record<string, string> = {
  "application-experience-program-telemetry/500": "Program compatibility fix",
  "application-experience-program-telemetry/505": "Program compatibility fix",
  "applocker-msi-and-script/8007": "Script or MSI blocked",
  "applocker-packaged-app-execution/8020": "Packaged app allowed",
  "application/0": "Quick Assist or Windows Script Host",
  "application/1": "Endpoint security alerts",
  "application/10002": "Application or service shutdown",
  "application/1002": "Application hang",
  "application/103": "F-Secure malware detection",
  "application/3": "McAfee or Trellix detection",
  "application/17": "Carbon Black connection attempt",
  "application/30": "ScreenConnect host ended the session",
  "application/33": "Carbon Black file reputation alert",
  "application/49": "Carbon Black upload error",
  "bits-client/64": "BITS job launch failed",
  "cisco-anyconnect-secure-mobility-client/2039": "VPN connection established",
  "cisco-anyconnect-secure-mobility-client/2048": "VPN encryption type",
  "cisco-anyconnect-secure-mobility-client/2072":
    "Active VPN interface addresses",
  "cisco-anyconnect-secure-mobility-client/2079": "VPN host configuration",
  "cisco-anyconnect-secure-mobility-client/2085": "VPN client address",
  "cisco-anyconnect-secure-mobility-client/2086": "VPN client address set",
  "cisco-anyconnect-secure-mobility-client/2127": "VPN address assigned",
  "cisco-anyconnect-secure-mobility-client/3021": "VPN client message",
  "cisco-anyconnect-secure-mobility-client/5005":
    "VPN gateway connection attempt",
  "cisco-secure-client-anyconnect-vpn/2086": "VPN client address set",
  "devicesetupmanager-admin/100": "Device setup service starting",
  "devicesetupmanager-admin/101": "Device setup service stopping",
  "datetimecontrolpanel/20000": "System time changed in Control Panel",
  "diagnostics-networking/1000": "Network diagnostic session started",
  "diagnostics-networking/2000": "Network diagnostic session completed",
  "grouppolicy/4017": "LDAP connection to Active Directory",
  "kaspersky-security/3203": "Threat detected",
  "kernel-pnp-configuration/400": "Device driver configuration",
  "kernel-pnp-configuration/410": "Device driver and service",
  "networkprofile/10000": "Network connected",
  "networkprofile/10001": "Network disconnected",
  "ntfs/10": "Volume allocation analysis",
  "ntfs/9": "Volume bitmap validation",
  "oalerts/300": "Office alert",
  "powershell/4104": "Script block logging",
  "powershellcore/4104": "Script block logging",
  "security/4611": "Trusted logon process registered",
  "security/4672": "Special privileges assigned",
  "security/4688": "Process created",
  "security/4696": "Primary token assigned to a process",
  "security/4698": "Scheduled task created",
  "security/4716": "Trusted domain details changed",
  "security/4720": "User account created",
  "security/4733": "Member removed from a local security group",
  "security/4738": "User account changed",
  "security/4777": "Domain controller rejected credentials",
  "security/4797": "Check for a blank password",
  "security/4799": "Local security group members enumerated",
  "security/5152": "Windows Filtering Platform blocked a packet",
  "security/5154": "Windows Filtering Platform allowed a listener",
  "security/5156": "Windows Filtering Platform allowed a connection",
  "security/5157": "Windows Filtering Platform blocked a connection",
  "security/5158": "Local port bind permitted",
  "security/5159": "Windows Filtering Platform blocked a port bind",
  "smbclient-security/31010": "SMB share connection failed",
  "smbserver-audit/3000": "SMB1 access attempt",
  "storage-classpnp/507": "Failed SCSI request",
  "smbclient-connectivity/30805": "SMB session lost",
  "smbclient-connectivity/30806": "SMB session restored",
  "symantec-endpoint-protection-client/100": "Management server online",
  "symantec-endpoint-protection-client/101": "Management server unreachable",
  "symantec-endpoint-protection-client/129": "File reputation check timed out",
  "symantec-endpoint-protection-client/200": "Content download succeeded",
  "symantec-endpoint-protection-client/201": "Content download failed",
  "symantec-endpoint-protection-client/202": "Content installation report",
  "symantec-endpoint-protection-client/23": "Auto-Protect enabled",
  "symantec-endpoint-protection-client/24": "Auto-Protect disabled",
  "symantec-endpoint-protection-client/34056": "Tamper protection disabled",
  "symantec-endpoint-protection-client/80": "Virus definitions failed to load",
  "sysmon/19": "WMI event filter",
  "sysmon/20": "WMI event consumer",
  "sysmon/21": "WMI filter and consumer binding",
  "sysmon/23": "File deletion and archiving",
  "sysmon/26": "File deletion detected",
  "sysmon/28": "File deletion blocked",
  "system/10000": "Device driver installation started",
  "system/1500": "Computer Group Policy processed",
  "system/35": "Time source selected",
  "system/37": "Time source reachable",
  "system/55": "Corrupt MFT record",
  "system/7045": "Service installed",
  "taskscheduler/100": "Scheduled task started",
  "taskscheduler/102": "Scheduled task completed",
  "taskscheduler/106": "Scheduled task registered",
  "taskscheduler/129": "Task process created",
  "taskscheduler/200": "Task action started",
  "taskscheduler/201": "Task action completed",
  "terminalservices-gateway/200": "Gateway access authorized",
  "terminalservices-gateway/300": "Resource access authorized",
  "terminalservices-gateway/312": "Outbound connection initiated",
  "terminalservices-gateway/313": "Inbound connection initiated",
  "terminalservices-localsessionmanager/39":
    "Session disconnected by another session",
  "terminalservices-localsessionmanager/40": "Session disconnect reason",
  "terminalservices-rdpclient/1102": "RDP multi-transport connection initiated",
  "terminalservices-rdpclient/1103":
    "RDP multi-transport connection established",
  "terminalservices-rdpclient/1105": "RDP multi-transport connection ended",
  "windows-powershell/400": "PowerShell engine started",
  "windows-powershell/403": "PowerShell engine stopped",
  "windows-defender/1000": "Antimalware scan started",
  "windows-defender/1001": "Antimalware scan completed",
  "windows-defender/1002": "Antimalware scan stopped early",
  "windows-defender/1003": "Antimalware scan paused",
  "windows-defender/1004": "Antimalware scan resumed",
  "windows-defender/1005": "Antimalware scan failed",
  "windows-defender/1006": "Threat detected",
  "windows-defender/1008": "Threat remediation failed",
  "windows-defender/1011": "Item deleted from quarantine",
  "windows-defender/1013": "Threat history deleted",
  "windows-defender/1116": "Threat detected",
  "windows-defender/1117": "Threat remediation action taken",
  "windows-defender/1134": "Attack surface reduction audit",
  "windows-defender/1150": "Defender health report",
  "windows-defender/2000": "Antimalware definitions updated",
  "windows-defender/2050": "File uploaded for analysis",
  "windows-firewall-with-advanced-security-firewall/2003":
    "Firewall setting changed",
  "windows-firewall-with-advanced-security-firewall/2004":
    "Firewall exception added",
  "windows-firewall-with-advanced-security-firewall/2005":
    "Firewall exception changed",
  "windows-firewall-with-advanced-security-firewall/2006":
    "Firewall exception removed",
  "windows-firewall-with-advanced-security-firewall/2011":
    "Blocked app notification failed",
  "wpd-mtpclassdriver/1005": "Mobile device connected via MTP",
};

const EVENT_PREFIX =
  /^(?:Remote Desktop Services: |(?:Warning|Error|Update) - )/u;

const CHANNEL_NAMES: Record<string, string> = {
  "application-experience-program-compatibility-assistant":
    "Compatibility Assistant",
  "application-experience-program-telemetry": "Program Telemetry",
  "cisco-anyconnect-secure-mobility-client": "Cisco AnyConnect",
  "cisco-secure-client-anyconnect-vpn": "Cisco Secure Client",
  "crowdstrike-falcon-sensor-csfalconservice": "CrowdStrike Falcon",
  "diagnostics-networking": "Network Diagnostics",
  "remotedesktopservices-rdpcorets": "RDP Core",
  "splashtop-splashtop-streamer-remote-session": "Splashtop",
  "symantec-endpoint-protection-client": "Symantec Endpoint Protection",
  taskscheduler: "Task Scheduler",
  "terminalservices-gateway": "RD Gateway",
  "terminalservices-localsessionmanager": "RDP Local Session Manager",
  "terminalservices-rdpclient": "RDP Client",
  "terminalservices-remoteconnectionmanager": "RDP Connection Manager",
  "windows-firewall-with-advanced-security-firewall": "Windows Firewall",
};

export function eventChannelName(event: EventLogEvent): string {
  return CHANNEL_NAMES[event.channelSlug] ?? event.channelLabel;
}

export function eventMeaning(event: EventLogEvent): string {
  return (
    EVENT_TITLES[event.slug] ??
    collapseWhitespace(event.title)
      .replace(EVENT_PREFIX, "")
      .replace(TRAILING_PUNCTUATION_PATTERN, "")
  );
}

export function buildEventLogTitle(event: EventLogEvent): string {
  return `Event ID ${event.eventId}: ${eventMeaning(event)} (${eventChannelName(event)})`;
}
