import type { EventField } from "./eventFields";
import type { EventLogInsight } from "./eventLogInsights";
import type { EventLogEvent } from "./eventlogs";
import { eventChannelName, eventMeaning } from "./eventLogTitles";

// Use the fields and provider messages in the linked EvtxECmd maps. Keep
// similar-looking events distinct, especially starts, results and failures.
const EVENT_SUMMARIES: Record<string, string> = {
  "application/0":
    "Application event ID 0 can come from Quick Assist or Windows Script Host. Check the provider before interpreting the message.",
  "application/1":
    "Application event ID 1 can come from CbDefense, CylanceSvc or Microsoft-Windows-Audit-CVE. Check the provider before interpreting the alert.",
  "application/3":
    "Application event ID 3 can come from McAfee or Trellix Endpoint Security. Check the process path, detected file and action in the provider message.",
  "application/17":
    "In Application event ID 17, the CbDefense sample names an application that tried to connect. Check the full message for the destination and outcome.",
  "application/30":
    "ScreenConnect reports that the host ended the remote session in Application event ID 30. Check the executable and message against the session timeline.",
  "application/33":
    "The CbDefense sample for Application event ID 33 reports a file reputation alert. Use the file path in the message to check the endpoint.",
  "application/49":
    "The CbDefense sample for Application event ID 49 shows an upload error. Check the message for the failed operation and error number.",
  "application/100":
    "ScreenConnect records a session connection in Application event ID 100. Check the message for the session and look for a disconnect in event 101.",
  "application/101":
    "ScreenConnect records a disconnect in Application event ID 101. Compare the message and timestamp with event 100 on the same host.",
  "application/201":
    "ScreenConnect records a file transfer in Application event ID 201. Check the action and file name against the remote session times.",
  "application/1000":
    "Application Error event ID 1000 records a fault. Look for the executable and module in the message and check for a Windows Error Reporting event 1001.",
  "application/1001":
    "Windows Error Reporting writes Application event ID 1001. Match the report to the faulting program and the time of any nearby event 1000.",
  "application/1002":
    "Application Hang event ID 1002 identifies a program that stopped responding. Check its message and compare it with crash reports on the same host.",
  "application/18453":
    "SQL Server uses Application event ID 18453 for a successful login with integrated authentication. Check the account and client in the message.",
  "application/18454":
    "SQL Server uses Application event ID 18454 for a successful SQL authentication login. Look for the account and client in the server message.",
  "application/18456":
    "SQL Server records failed logins in Application event ID 18456. Check the reason, account and client before grouping attempts by source.",
  "application-experience-program-telemetry/500":
    "Program Telemetry event ID 500 names a compatibility fix. Compare ExePath and FixName with the process that started at StartTime.",
  "application-experience-program-telemetry/505":
    "Use FixID and FixName in Program Telemetry event ID 505 to identify the compatibility fix. Match ProcessId and StartTime to the executable.",
  "bits-client/3":
    "BITS event ID 3 records a new transfer job. Check jobOwner and processPath, then use jobId to track completion or cancellation.",
  "bits-client/4":
    "BITS event ID 4 marks a job completing. Compare bytesTransferred and fileCount with the job created under the same jobId in event 3.",
  "bits-client/5":
    "BITS event ID 5 records a cancellation. Check User and jobOwner and trace jobId to the process that created the job in event 3.",
  "bits-client/59":
    "BITS event ID 59 marks a transfer starting. Match the job Id and url to a later stop event before inferring how much data moved.",
  "bits-client/60":
    "BITS event ID 60 marks a transfer stopping. Check hr and compare bytesTransferred with bytesTotal before treating the transfer as complete.",
  "bits-client/61":
    "BITS event ID 61 reports a stopped transfer. Match transferId and url to the job and check hr and bytesTransferred for its outcome.",
  "bits-client/64":
    "BITS event ID 64 records a failed program launch. Check Pgm for the command, Job for the transfer and hr for the error code.",
  "cisco-anyconnect-secure-mobility-client/2039":
    "Cisco AnyConnect event ID 2039 from acvpnagent confirms the VPN could pass data. Check traffic logs to establish what crossed the tunnel.",
  "cisco-anyconnect-secure-mobility-client/2085":
    "Cisco AnyConnect event ID 2085 records the IP address acvpnagent calls public. The sample contains a private address, so check the network context.",
  "cisco-anyconnect-secure-mobility-client/2086":
    "Cisco AnyConnect event ID 2086 records the address acvpnagent reports as public. Compare it with the VPN adapter address in event 2127.",
  "cisco-anyconnect-secure-mobility-client/2127":
    "Cisco AnyConnect event ID 2127 lists the VPN adapter configuration. Use the assigned IP to match activity to the VPN session and host.",
  "cisco-secure-client-anyconnect-vpn/2039":
    "Cisco Secure Client event ID 2039 from csc_vpnagent confirms the VPN connected. Match the time with gateway logs to identify the session.",
  "cisco-secure-client-anyconnect-vpn/2086":
    "Cisco Secure Client event ID 2086 records the address csc_vpnagent calls public. The sample uses a private IP, so verify it against gateway logs.",
  "ciscosecureendpoint-events/100":
    "Cisco Secure Endpoint event ID 100 includes ProcessName and ParentProcessName. Check AttackInfo and SuspiciousFiles to identify what triggered the alert.",
  "ciscosecureendpoint-events/1300":
    "Cisco Secure Endpoint event ID 1300 identifies a detection by name and engine. Check ParentName and DetectedFilePath for the process and file.",
  "ciscosecureendpoint-events/1310":
    "Cisco Secure Endpoint event ID 1310 pairs DetectionId with DetectedFilePath. Check the same ID in other endpoint alerts for detection details.",
  "crowdstrike-falcon-sensor-csfalconservice/3":
    "CrowdStrike Falcon event ID 3 includes a device path in ObjectName. Check the sensor alert for the action taken before assuming the file was blocked.",
  "crowdstrike-falcon-sensor-csfalconservice/4":
    "CrowdStrike Falcon event ID 4 records ObjectName. Map the volume path to the host and use the alert time to check for matching process activity.",
  "hyper-v-vmms-admin/13002":
    "Hyper-V VMMS event ID 13002 records creation of a virtual machine. Use VmId to trace it across later events even if the display name changes.",
  "hyper-v-vmms-admin/18304":
    "Hyper-V VMMS event ID 18304 identifies a new virtual machine by VmName and VmId. Compare the ID with event 13002 before counting separate creations.",
  "hyper-v-worker-admin/18504":
    "Hyper-V Worker event ID 18504 records a VM shutdown. Check Force and Reason in the event data and use VmId to identify the guest.",
  "hyper-v-worker-admin/18508":
    "Hyper-V Worker event ID 18508 records a shutdown. The sample names the VM and its ID but gives no reason. Check nearby events for the same VmId.",
  "kaspersky-endpoint-security/302":
    "The Kaspersky event ID 302 sample reports a malicious file. Check the object path, initiating user and result in the antivirus message.",
  "kaspersky-endpoint-security/362":
    "The Kaspersky event ID 362 sample reports a blocked link. Check the application, process ID and link in the Web Threat Protection message.",
  "kernel-pnp-configuration/400":
    "Kernel-PnP event ID 400 records device configuration. Check DeviceInstanceId, DriverName and DriverVersion to identify the device and driver.",
  "kernel-pnp-configuration/410":
    "Kernel-PnP event ID 410 includes the device driver and service. Check Problem and Status before concluding that the device failed to start.",
  "networkprofile/10000":
    "NetworkProfile event ID 10000 marks a network connection. Match the profile Guid and Name to event 10001 to find the disconnect.",
  "networkprofile/10001":
    "NetworkProfile event ID 10001 marks a network disconnect. Check the same Guid in event 10000 for the start of the connection.",
  "ntfs/142":
    "NTFS event ID 142 records the volume name and free space range. Match VolumeGuid to the attached drive and check IsBootVolume.",
  "ntfs/145":
    "NTFS event ID 145 includes a VolumeCorrelationId and latency data. Use the ID to trace the volume if the sample’s VolumeName field is empty.",
  "oalerts/300":
    "OAlerts event ID 300 records a Microsoft Office alert. Read the application name and message to identify the document or user prompt involved.",
  "remotedesktopservices-rdpcorets/98":
    "RDP Core event ID 98 records a connection. The sample has empty EventData. Check session logon records before attributing it to a user.",
  "security/1100":
    "Security event ID 1100 means the Windows Event Log service stopped. Compare its timestamp with System shutdown events to explain any gap.",
  "security/4608":
    "Security event ID 4608 records Windows startup. Use its time to separate this boot’s logon sessions from those on the previous boot.",
  "security/4616":
    "Security event ID 4616 records a clock change. Compare PreviousTime with NewTime and check ProcessName before ordering nearby events.",
  "security/4657":
    "Security event ID 4657 records a registry value change. Use ObjectName and ObjectValueName to locate the value and compare OldValue with NewValue.",
  "security/4696":
    "Security event ID 4696 records a primary token assigned to a process on older Windows systems. Compare TargetUserName and TargetProcessName.",
  "security/4699":
    "Security event ID 4699 records a scheduled task deletion. Check TaskName and SubjectUserName and compare TaskContent with the original task.",
  "security/4700":
    "Security event ID 4700 records a scheduled task being enabled. Check SubjectUserName and TaskName, then look for the next run in Task Scheduler.",
  "security/4701":
    "Security event ID 4701 records a scheduled task being disabled. Identify TaskName and the account in SubjectUserName before checking for missed runs.",
  "security/4716":
    "Security event ID 4716 records a change to domain trust information. Check DomainName, TdoDirection and SidFilteringEnabled for the affected trust.",
  "security/4719":
    "Security event ID 4719 records an audit policy change. Check SubcategoryGuid and AuditPolicyChanges to identify which events may stop appearing.",
  "security/4772":
    "The Security log defines event ID 4772 for a failed Kerberos ticket request. The map notes that Windows does not currently generate this event.",
  "security/4773":
    "Security event ID 4773 describes a failed Kerberos service ticket request. The map notes that Windows does not currently log this ID.",
  "security/4774":
    "Security event ID 4774 describes an account mapped for logon. The map notes that Windows does not generate success events for this ID.",
  "security/4775":
    "Security event ID 4775 describes a failed account mapping for logon. The map notes that Windows does not currently generate this event.",
  "security/4777":
    "Security event ID 4777 describes a domain controller rejecting credentials. The map notes that Windows does not currently log this ID.",
  "security/4802":
    "Security event ID 4802 marks a screen saver starting. Check the target account and look for event 4803 on the same host when the screen saver closes.",
  "security/5152":
    "Security event ID 5152 records a packet blocked by the Windows Filtering Platform. Check Application, Direction and the source and destination addresses.",
  "security/5154":
    "Security event ID 5154 records permission for an application to listen on a port. Check SourceAddress and SourcePort to identify the local endpoint.",
  "security/5156":
    "Security event ID 5156 records a connection allowed by the Windows Filtering Platform. Match Application and ProcessID with process creation event 4688.",
  "security/5157":
    "Security event ID 5157 records a blocked connection. Check Application, Direction and DestPort to identify the process and intended destination.",
  "security/5158":
    "Security event ID 5158 records an allowed local port bind. Check Application and SourcePort, then use connection records to confirm traffic.",
  "security/5159":
    "Security event ID 5159 records a blocked local port bind. Check the application, source address and port before looking for a subsequent retry.",
  "sentinelone/91":
    "SentinelOne event ID 91 records a script logging attempt. Check ScriptName, StartTime and Duration against the endpoint’s process history.",
  "splashtop-splashtop-streamer-remote-session/1000":
    "Splashtop event ID 1000 marks the start of a remote session. Match SRC_Name and Session_ID with transfer events on the same host.",
  "splashtop-splashtop-streamer-remote-session/1001":
    "Splashtop event ID 1001 marks a session ending. Use Duration_Time and the matching Session_ID in event 1000 to check the start time.",
  "splashtop-splashtop-streamer-remote-session/1100":
    "The Splashtop event ID 1100 sample shows a transfer from SRS_Name to SRC_Name. Match File_Name and Session_ID to the remote session.",
  "splashtop-splashtop-streamer-remote-session/1101":
    "The Splashtop event ID 1101 sample shows a transfer from SRC_Name to SRS_Name. Check SRS_Path and File_Name on the receiving device.",
  "splashtop-splashtop-streamer-remote-session/1110":
    "Splashtop event ID 1110 maps a file transfer to Session_ID. Check Error_code and the file on the destination before treating the transfer as complete.",
  "splashtop-splashtop-streamer-remote-session/1111":
    "For Splashtop event ID 1111, compare SRC_Path and SRS_Path with the remote session. Check Error_code and confirm whether the file arrived.",
  "symantec-endpoint-protection-client/100":
    "Symantec Endpoint Protection event ID 100 reports that the client can reach its management server. Compare the time with outages in event 101.",
  "symantec-endpoint-protection-client/202":
    "The Symantec event ID 202 sample reports a successful content installation. The map title repeats event 100, so verify the product and revision in the message.",
  "sysmon/11":
    "Sysmon event ID 11 records a file created or overwritten. Use TargetFilename to locate the file and ProcessGuid to find the process in event 1.",
  "sysmon/16":
    "Sysmon event ID 16 records a configuration change. Compare ConfigurationFileHash with the approved version before interpreting any change in coverage.",
  "sysmon/17":
    "Sysmon event ID 17 records a named pipe being created. Match PipeName to event 18 and use ProcessGuid to identify the creator.",
  "sysmon/18":
    "Sysmon event ID 18 identifies a process connecting to a named pipe. Check Image and compare PipeName with creation event 17.",
  "sysmon/23":
    "Sysmon event ID 23 records a file deletion. Check Archived to see if Sysmon kept a copy, then use TargetFilename and Hashes to identify it.",
  "sysmon/26":
    "Sysmon event ID 26 logs a file deletion without archiving the file. Match ProcessGuid to event 1 to identify the process that deleted TargetFilename.",
  "system/1":
    "Check the provider of System event ID 1. Kernel-General records a clock change, while Power-Troubleshooter reports sleep and wake times.",
  "system/35":
    "Windows Time Service selected a time source in System event ID 35. Check TimeSource and CurrentStratumNumber before comparing clocks across hosts.",
  "system/37":
    "Windows Time Service reports a reachable time source in System event ID 37. Look for the same TimeSource in event 35 to confirm selection.",
  "system/56":
    "TermDD event ID 56 in the System log can contain a peer address and a binary status code. Decode the status before interpreting the RDP connection.",
  "system/1500":
    "System event ID 1500 records computer Group Policy processing. Check DCName for the domain controller and compare the processing time with startup.",
  "system/1501":
    "System event ID 1501 records user Group Policy processing. Match DCName and the processing time to the user’s logon on the same host.",
  "system/1116":
    "Microsoft Antimalware reports a detection in System event ID 1116. Read the threat and path in the message and check separate records for remediation.",
  "system/6005":
    "System event ID 6005 marks the Event Log service starting. Check for nearby operating system startup events before using it as a boot time.",
  "system/6006":
    "System event ID 6006 marks the Event Log service stopping. Compare the time with shutdown records to explain gaps in the event stream.",
  "system/6008":
    "System event ID 6008 reports an unexpected shutdown. Read the previous shutdown time in the message separately from the time Windows wrote this event.",
  "system/7031":
    "System event ID 7031 records an unexpected service exit. Check the service name in param1 and the planned recovery action in param5.",
  "taskscheduler/100":
    "Task Scheduler event ID 100 records a task starting. Use InstanceId to find its completion in event 102 and UserContext to identify the account.",
  "taskscheduler/102":
    "Task Scheduler event ID 102 marks a task instance finishing. Compare InstanceId with event 100 and check each action’s result in event 201.",
  "taskscheduler/106":
    "Task Scheduler event ID 106 records task registration. Check TaskName and UserContext, then look for event 100 to see whether the task started.",
  "taskscheduler/129":
    "Task Scheduler event ID 129 records process creation for a task. Use TaskName, Path and ProcessID to trace the executable launched by the scheduler.",
  "taskscheduler/200":
    "Task Scheduler event ID 200 records an action starting. Match TaskInstanceId and ActionName with event 201 to check how that action ended.",
  "taskscheduler/201":
    "Task Scheduler event ID 201 records a completed action. Check ResultCode and compare TaskInstanceId with event 200 for the start of that action.",
  "winlogon/811":
    "Winlogon event ID 811 records user activity. The sample pairs opcode 1 with Event 5, which the map identifies as a system unlock.",
  "winlogon/812":
    "The Winlogon event ID 812 sample has opcode 2. Compare Event and SubscriberName with event 811 on the same host to trace the activity.",
  "windows-defender/1000":
    "Defender event ID 1000 records a scan starting. Check Scan Parameters and Scan Resources for its scope, then follow Scan ID to the result.",
  "windows-defender/1001":
    "Defender event ID 1001 records a completed scan. Match Scan ID to event 1000 and check the elapsed scan time. Detections have separate records.",
  "windows-defender/1002":
    "Defender event ID 1002 means a scan stopped early. Match Scan ID to event 1000 to find which scan was interrupted and what it covered.",
  "windows-defender/1003":
    "Defender event ID 1003 marks a paused scan. Look for the same Scan ID in event 1004 to check whether the scan resumed.",
  "windows-defender/1004":
    "Defender event ID 1004 marks a resumed scan. Compare Scan ID with pause event 1003 and completion event 1001 to reconstruct the interruption.",
  "windows-defender/1005":
    "Defender event ID 1005 records a failed scan. Read Error Code and Error Description, then match Scan ID with event 1000 to check what was in scope.",
  "windows-defender/1008":
    "Defender event ID 1008 records failed remediation. Check Cleaning Action and Error Code, then use Detection ID to find the original threat.",
  "windows-defender/1011":
    "Defender event ID 1011 records an item deleted from quarantine. Check Threat Name, Path and User against the original detection.",
  "windows-defender/1013":
    "Defender event ID 1013 records threat history being deleted. Check Timestamp and User and look for earlier detections in forwarded logs.",
  "windows-defender/1134":
    "Defender event ID 1134 records an attack surface reduction audit. Check Policy Rule Id, Enforcement Level and Target before concluding a block occurred.",
  "windows-defender/1150":
    "Defender event ID 1150 reports antivirus health at a point in time. Check the platform, engine and signature versions recorded on the host.",
  "windows-defender/2000":
    "Defender event ID 2000 records an update to antimalware definitions. Compare the previous and current signature versions with the detection time.",
  "windows-defender/2050":
    "Defender event ID 2050 records a file uploaded for analysis. Use Filename and Sha256 to identify the file and look for a separate verdict.",
  "windows-defender/5000":
    "Defender event ID 5000 records real-time protection turning on. Look for event 5001 on the same host to measure any gap in protection.",
  "windows-firewall-with-advanced-security-firewall/2003":
    "Windows Firewall event ID 2003 records a setting change. Check SettingValue, ModifyingUser and ModifyingApplication for the value and source.",
  "windows-firewall-with-advanced-security-firewall/2004":
    "Windows Firewall event ID 2004 records a new rule. Match RuleName and ApplicationPath to the program and check which user added the exception.",
  "windows-firewall-with-advanced-security-firewall/2005":
    "Windows Firewall event ID 2005 records a rule change. Match RuleId to the earlier rule and compare the application path, action and direction.",
  "windows-firewall-with-advanced-security-firewall/2006":
    "Windows Firewall event ID 2006 records a deleted rule. Use RuleId to find its earlier settings and ModifyingApplication to identify the program.",
};

const MAX_LENGTH = 158;
const NON_SPECIFIC_FIELD =
  /^(?:Unused\d*|SupportInfo\d+|RuleName|param\d+|Product (?:Name|Version))$/iu;

// Prefer whole instructions to clipped titles or fragments of XML field names.
export function buildEventLogDescription(
  event: EventLogEvent,
  fields: Pick<EventField, "name">[],
  insight?: EventLogInsight
): string {
  const answer = insight?.answer ?? EVENT_SUMMARIES[event.slug];
  if (answer && answer.length <= MAX_LENGTH) {
    return answer;
  }

  const channel = eventChannelName(event);
  const label = `${channel} event ID ${event.eventId} (${eventMeaning(event)})`;
  const provider = event.maps[0]?.provider;
  const names = fields
    .map(({ name }) => name)
    .filter((name) => !NON_SPECIFIC_FIELD.test(name));
  const options = [];
  if (names.length > 0) {
    const pair = names.slice(0, 2).join(" and ");
    options.push(
      `For ${label}, check ${pair} against other records from the same host.`,
      `For ${label}, check ${pair} in the event XML.`,
      `For ${label}, check ${names[0]} in the event XML.`
    );
  }
  if (provider && event.maps.length === 1) {
    options.push(
      `For ${label}, check the ${provider} message and timestamp on the affected host.`,
      `For ${label}, read the message from ${provider}.`
    );
  }
  return (
    options.find((option) => option.length <= MAX_LENGTH) ??
    `For ${label}, match the provider and timestamp to the host’s activity.`
  );
}
