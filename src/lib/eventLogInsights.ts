import { getEventBySlug, loadEventLogEvents } from "./eventlogs";
import type { EventLogEvent } from "./eventlogs";
import type { SourceReference } from "./referenceLinks";

export interface EventLogInsight {
  answer: string;
  check: string[];
  attackerUse?: string;
  enable?: string;
  references?: SourceReference[];
  related: string[];
}

const AUDIT_USER_ACCOUNT_MANAGEMENT =
  "Turn on Advanced Audit Policy > Account Management > Audit User Account Management (Success). Domain accounts log on the domain controllers, local accounts on the host itself.";
const AUDIT_SECURITY_GROUP_MANAGEMENT =
  "Turn on Advanced Audit Policy > Account Management > Audit Security Group Management (Success).";
const AUDIT_LOGON =
  "Turn on Advanced Audit Policy > Logon/Logoff > Audit Logon (Success and Failure). Most Windows versions enable it by default.";
const AUDIT_OTHER_OBJECT_ACCESS =
  "Turn on Advanced Audit Policy > Object Access > Audit Other Object Access Events (Success).";
const AUDIT_KERBEROS_TGT =
  "Turn on Advanced Audit Policy > Account Logon > Audit Kerberos Authentication Service on the domain controllers.";
const AUDIT_DETAILED_FILE_SHARE =
  "Turn on Advanced Audit Policy > Object Access > Audit File Share (5140) or Audit Detailed File Share (5145).";
const SCRIPT_BLOCK_LOGGING =
  "Turn on Administrative Templates > Windows Components > Windows PowerShell > Turn on PowerShell Script Block Logging. Windows logs suspicious blocks as warnings even when the policy is off.";
const MODULE_LOGGING =
  "Turn on Administrative Templates > Windows Components > Windows PowerShell > Turn on Module Logging, with module name * to log all modules.";
const ALWAYS_LOGGED =
  "Windows logs this event by default. No policy change is necessary.";
const SYSMON_CONFIG =
  "Install Sysmon with a configuration that includes this event type, for example the SwiftOnSecurity or Olaf Hartong sysmon-modular configuration.";

const INSIGHTS: Record<string, EventLogInsight> = {
  "powershell/4103": {
    answer:
      "Event 4103 is PowerShell module logging. It records each command in a pipeline with its parameters and the user and host that ran it.",
    attackerUse:
      "Shows cmdlets such as Invoke-WebRequest, Add-MpPreference and New-Object Net.WebClient with their real parameter values, also when the script was obfuscated.",
    check: [
      "Payload: the command name and its parameter bindings.",
      "ContextInfo: Host Application (full command line), User and Script Name.",
      "Correlate with event 4104 for the full script text.",
    ],
    enable: MODULE_LOGGING,
    related: [
      "powershell/4104",
      "windows-powershell/800",
      "windows-powershell/400",
    ],
  },
  "powershell/4104": {
    answer:
      "Windows PowerShell event ID 4104 records the text of a script block. If the text spans several events, use ScriptBlockId to find the other parts.",
    attackerUse:
      "Captures encoded commands, download cradles, AMSI bypasses and in-memory tools such as Mimikatz or PowerView. Warning level 4104 events mark blocks that Windows flagged as suspicious.",
    check: [
      "ScriptBlockText: the code PowerShell processed. The presence of a line in the script does not prove that the line ran.",
      "ScriptBlockId: group events with the same ID on the same host. Sort by MessageNumber and check for missing parts against MessageTotal.",
      "Path: empty for interactive or encoded commands, a file path for .ps1 scripts.",
      "Level: Warning (3) means Windows found suspicious keywords in the block.",
    ],
    enable: SCRIPT_BLOCK_LOGGING,
    references: [
      {
        label: "Windows PowerShell 5.1: Script block logging",
        url: "https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_logging?view=powershell-5.1",
      },
    ],
    related: [
      "powershellcore/4104",
      "powershell/4103",
      "windows-powershell/400",
      "windows-powershell/403",
      "security/4688",
      "sysmon/1",
    ],
  },
  "powershellcore/4104": {
    answer:
      "PowerShell 7 logs script block text as event ID 4104 in PowerShellCore/Operational. Windows PowerShell uses a separate log, even on the same computer.",
    check: [
      "ScriptBlockText: read the code PowerShell processed. Check Path for the source file, if available.",
      "MessageNumber and MessageTotal: if you have part 1 of 7, find the other six events with the same ScriptBlockId on that host before interpreting the code.",
      "Channel: if both PowerShell editions are installed, check Microsoft-Windows-PowerShell/Operational for Windows PowerShell activity too.",
    ],
    enable:
      "In Group Policy, go to Administrative Templates > PowerShell Core and enable Turn on PowerShell Script Block Logging. Start a new PowerShell session.",
    references: [
      {
        label: "PowerShell 7: Logging on Windows",
        url: "https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_logging_windows?view=powershell-7.5",
      },
    ],
    related: ["powershell/4104", "security/4688", "sysmon/1"],
  },
  "security/1102": {
    answer:
      "Event 1102 shows that someone cleared the Security event log. It records the account that cleared it.",
    attackerUse:
      "Attackers clear logs to remove evidence (MITRE T1070.001). A 1102 event during an incident is a strong signal by itself.",
    check: [
      "SubjectUserName and SubjectDomainName: the account that cleared the log.",
      "The event time: the earliest time left in the log after the clear.",
      "Look for system/104 events at the same time for other logs.",
      "Use other sources for the missing period: forwarded logs, SIEM, Prefetch and SRUM.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/104", "security/1100", "security/4719"],
  },
  "security/4624": {
    answer:
      "Event 4624 shows a successful logon. The logon type tells how the account logged on: 2 interactive, 3 network, 10 Remote Desktop.",
    attackerUse:
      "Lateral movement appears as type 3 (SMB, PsExec, WMI) or type 10 (RDP) logons from unusual hosts. Type 9 with logon process seclogo can show pass-the-hash with runas /netonly or Mimikatz.",
    check: [
      "LogonType: 2 interactive, 3 network, 4 batch, 5 service, 7 unlock, 8 network cleartext, 9 new credentials, 10 remote interactive, 11 cached.",
      "TargetUserName and TargetDomainName: the account that logged on.",
      "IpAddress and WorkstationName: the source of the logon.",
      "TargetLogonId: use it to find the matching 4634 logoff and 4672 privileges.",
      "AuthenticationPackageName: NTLM where you expect Kerberos is worth a look.",
    ],
    enable: AUDIT_LOGON,
    related: [
      "security/4625",
      "security/4634",
      "security/4672",
      "security/4648",
      "terminalservices-localsessionmanager/21",
    ],
  },
  "security/4625": {
    answer:
      "Security event ID 4625 records a failed logon. Check Status and SubStatus for the reason and IpAddress for the source.",
    attackerUse:
      "Many failures for one account show brute force. Failures for many accounts from one source show password spraying. SubStatus 0xC0000064 shows user name guessing.",
    check: [
      "SubStatus 0xC000006A: wrong password. 0xC0000064: account does not exist. 0xC0000234: account locked out.",
      "SubStatus 0xC0000072: account disabled. 0xC0000071: password expired. 0xC000015B: logon type not granted.",
      "IpAddress and WorkstationName: the source of the attempts.",
      "LogonType: 3 for SMB or network, 10 for RDP.",
      "Look for a 4624 from the same source after the failures: a successful guess.",
    ],
    enable: AUDIT_LOGON,
    related: [
      "security/4624",
      "security/4740",
      "security/4776",
      "security/4771",
    ],
  },
  "security/4634": {
    answer:
      "Event 4634 shows that a logon session ended. Match its TargetLogonId to a 4624 event to get the session length.",
    check: [
      "TargetLogonId: the same value as in the 4624 logon event.",
      "LogonType: network (3) sessions log off a few seconds after they start, which is normal.",
      "For interactive sessions, event 4647 (user-initiated logoff) is often more accurate.",
      "A missing 4634 does not prove the session stayed open: shutdowns and crashes skip it.",
    ],
    enable: AUDIT_LOGON,
    related: [
      "security/4624",
      "security/4672",
      "terminalservices-localsessionmanager/23",
    ],
  },
  "security/4648": {
    answer:
      "Event 4648 shows that a process logged on with explicit credentials, different from the current user. It is logged on the source host.",
    attackerUse:
      "Shows runas, net use /user, PsExec -u and scheduled tasks with stored credentials. On the source host it shows which account was used to reach which server.",
    check: [
      "SubjectUserName: the account that ran the process.",
      "TargetUserName: the credentials that were used.",
      "TargetServerName: the remote host, or localhost.",
      "ProcessName: the program that used the credentials.",
    ],
    enable: AUDIT_LOGON,
    related: ["security/4624", "security/4672", "security/5140"],
  },
  "security/4658": {
    answer:
      "Event 4658 shows that a process closed its handle to an audited object, such as a file or registry key.",
    check: [
      "HandleId: match it with the 4656 or 4663 event that opened or used the handle.",
      "ProcessName: the program that accessed the object.",
      "The time between open and close shows how long the object was in use.",
      "It is noisy. Filter on the objects that have a SACL and are relevant to the case.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Object Access > Audit File System or Audit Registry, and set a SACL on the objects to watch.",
    related: ["security/4656", "security/4663"],
  },
  "security/4672": {
    answer:
      "Event 4672 shows that a new logon received sensitive privileges, such as SeDebugPrivilege. It marks administrator-level logons.",
    attackerUse:
      "An admin logon from an unexpected account or host is a lateral movement lead. SYSTEM and service account entries are normal noise.",
    check: [
      "SubjectLogonId: the same value as TargetLogonId in the 4624 event a moment before.",
      "PrivilegeList: SeDebugPrivilege, SeTcbPrivilege and SeBackupPrivilege matter most.",
      "Filter out SYSTEM, LOCAL SERVICE and NETWORK SERVICE.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Logon/Logoff > Audit Special Logon (Success).",
    related: ["security/4624", "security/4648", "security/4688"],
  },
  "security/4688": {
    answer:
      "Event 4688 shows that a process was created, with its path, parent process and, when the policy is on, the full command line.",
    attackerUse:
      "Shows execution of attacker tools and living-off-the-land binaries such as powershell.exe, rundll32.exe, certutil.exe and wmic.exe.",
    check: [
      "NewProcessName and CommandLine: what ran and with which arguments.",
      "ParentProcessName: an Office program that starts cmd.exe or powershell.exe is suspicious.",
      "TokenElevationType: %%1937 means the process ran elevated after a UAC prompt.",
      "SubjectLogonId: link the process to its 4624 logon session.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Detailed Tracking > Audit Process Creation. For command lines, also turn on Administrative Templates > System > Audit Process Creation > Include command line in process creation events.",
    related: ["security/4689", "sysmon/1", "powershell/4104", "security/4624"],
  },
  "security/4689": {
    answer:
      "Event 4689 shows that a process exited. With the matching 4688 event it gives the run time of the process.",
    check: [
      "ProcessId and ProcessName: match them with the 4688 NewProcessId.",
      "Status: the exit code of the process.",
      "A very short run time for an installer or script can show a failed or blocked attempt.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Detailed Tracking > Audit Process Termination.",
    related: ["security/4688", "sysmon/1"],
  },
  "security/4697": {
    answer:
      "Event 4697 shows that a service was installed. It is the Security log version of System event 7045 and adds the account that installed it.",
    attackerUse:
      "PsExec (PSEXESVC), Cobalt Strike and Impacket install services for remote execution. Look for random names and paths in ADMIN$, Temp or with cmd /c and powershell -enc.",
    check: [
      "ServiceName and ServiceFileName: the name and the command the service runs.",
      "ServiceAccount: LocalSystem is the most common for malicious services.",
      "ServiceStartType: 3 demand start is typical for one-time execution services.",
      "SubjectUserName: the account that installed the service.",
    ],
    enable:
      "Turn on Advanced Audit Policy > System > Audit Security System Extension (Success).",
    related: ["system/7045", "system/7036", "security/4624", "security/5145"],
  },
  "security/4698": {
    answer:
      "Windows event ID 4698 records who created a scheduled task. To check whether an action started, look for Task Scheduler event 200 on the same host.",
    attackerUse:
      "Scheduled tasks are a common persistence and remote execution method (MITRE T1053.005). Impacket atexec and many malware families create them.",
    check: [
      "TaskName: use the full path, including the folder. Two tasks can have the same name in different folders.",
      "SubjectUserName: the account that registered the task. The Principal in TaskContent can specify a different account to run it.",
      "TaskContent: check Triggers for the schedule. For an Exec action, read Command and Arguments together to see what the task would run.",
      "Execution: find the same task path in Task Scheduler event 200. Match TaskInstanceId and ActionName to event 201 for the result of that action.",
    ],
    enable: AUDIT_OTHER_OBJECT_ACCESS,
    related: [
      "security/4702",
      "security/4699",
      "taskscheduler/106",
      "taskscheduler/200",
      "taskscheduler/201",
    ],
  },
  "security/4702": {
    answer:
      "Event 4702 shows that an existing scheduled task was updated. TaskContentNew holds the task XML after the change.",
    attackerUse:
      "Attackers change the action of a trusted task to run their payload and keep the familiar name. Windows Update and Office also update tasks often.",
    check: [
      "TaskName: the task that changed.",
      "TaskContentNew: compare the Exec Command with the original task.",
      "SubjectUserName: SYSTEM is common for updates, a user account is less common.",
    ],
    enable: AUDIT_OTHER_OBJECT_ACCESS,
    related: [
      "security/4698",
      "security/4699",
      "security/4700",
      "security/4701",
    ],
  },
  "security/4720": {
    answer:
      "Windows event ID 4720 records user account creation. SubjectUserName identifies the creator. TargetUserName identifies the new account.",
    attackerUse:
      "Attackers create local or domain accounts for persistence (MITRE T1136), then add them to Administrators or Remote Desktop Users.",
    check: [
      "TargetUserName and TargetDomainName: check whether the account belongs to the local computer or a domain.",
      "SubjectUserName and SubjectUserSid: a SID of S-1-5-18 identifies LocalSystem. It does not identify a person at the keyboard.",
      "SubjectLogonId: match it to TargetLogonId in event 4624 on the same computer during the same boot to find the creator's logon session.",
      "TargetSid: follow the account even after a rename. Match this SID to MemberSid in events 4732 and 4728 to see which groups it joined.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    references: [
      {
        label: "Windows security identifiers and well-known SIDs",
        url: "https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/understand-security-identifiers",
      },
    ],
    related: [
      "security/4624",
      "security/4722",
      "security/4724",
      "security/4738",
      "security/4732",
      "security/4728",
      "security/4726",
    ],
  },
  "security/4722": {
    answer:
      "Event 4722 shows that a user account was enabled. Windows also logs it right after it creates a new account.",
    attackerUse:
      "Attackers enable disabled accounts, such as the built-in Administrator or Guest, to get access without a new account.",
    check: [
      "TargetUserName: the account that was enabled.",
      "SubjectUserName: the account that enabled it.",
      "A 4722 without a 4720 before it means an existing account was turned back on.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4720", "security/4725", "security/4738"],
  },
  "security/4723": {
    answer:
      "Event 4723 shows that a user tried to change their own password. A password reset by another account is event 4724.",
    check: [
      "TargetUserName: the account whose password changed.",
      "SubjectUserName: the same as TargetUserName for a normal change.",
      "Keywords: Audit Failure means the change was rejected, for example by password policy.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4724", "security/4738"],
  },
  "security/4725": {
    answer:
      "Security event ID 4725 records an account being disabled. TargetUserName identifies the disabled account and SubjectUserName identifies who disabled it.",
    attackerUse:
      "Ransomware operators sometimes disable admin accounts to slow down the response.",
    check: [
      "TargetUserName: the account that was disabled.",
      "SubjectUserName: the account that disabled it.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4722", "security/4726", "security/4738"],
  },
  "security/4726": {
    answer:
      "Security event ID 4726 records a user account deletion. Check SubjectUserName for who deleted it and trace the deleted account by TargetSid.",
    attackerUse:
      "Attackers delete the accounts they created to remove traces. A 4720 and 4726 pair for the same name in a short time is suspicious.",
    check: [
      "TargetUserName and TargetSid: the deleted account.",
      "SubjectUserName: the account that deleted it.",
      "Search for the TargetSid in older logon events to see what the account did.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4720", "security/4725", "security/4733"],
  },
  "security/4732": {
    answer:
      "Event 4732 shows that a member was added to a security-enabled local group, such as Administrators or Remote Desktop Users.",
    attackerUse:
      "Adding an account to the local Administrators or Remote Desktop Users group gives persistence and remote access (MITRE T1098).",
    check: [
      "TargetUserName: the group name.",
      "MemberSid and MemberName: the account that was added.",
      "SubjectUserName: the account that made the change.",
    ],
    enable: AUDIT_SECURITY_GROUP_MANAGEMENT,
    related: [
      "security/4733",
      "security/4728",
      "security/4720",
      "security/4799",
    ],
  },
  "security/4733": {
    answer:
      "Security event ID 4733 records a removal from a local security group. Check MemberSid for the account and TargetUserName for the group.",
    attackerUse:
      "Attackers remove their account from Administrators after use to hide it, or remove defenders' accounts.",
    check: [
      "TargetUserName: the group name.",
      "MemberSid: the account that was removed.",
      "SubjectUserName: the account that made the change.",
    ],
    enable: AUDIT_SECURITY_GROUP_MANAGEMENT,
    related: ["security/4732", "security/4726"],
  },
  "security/4738": {
    answer:
      "Windows event ID 4738 records a user account change. If every field under Changed Attributes shows a dash, the change may involve an unlisted attribute.",
    attackerUse:
      "Watch for 'Don't Require Preauth' in UserAccountControl (AS-REP roasting), 'Password not required', a new SidHistory or a changed ScriptPath.",
    check: [
      "TargetUserName identifies the account that changed. SubjectUserName identifies the account that requested the change.",
      "Changed Attributes: a change to the account's permissions can leave a dash in every field. For local accounts, unchanged fields can still show their previous values.",
      "OldUacValue and NewUacValue: compare the account flags before and after the change. UserAccountControl lists the flags that changed.",
      "PasswordLastSet: the timestamp alone cannot tell you who changed the password. Check event 4723 for a change attempt or 4724 for a reset attempt.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: [
      "security/4720",
      "security/4722",
      "security/4723",
      "security/4724",
      "security/4725",
      "security/4781",
    ],
  },
  "security/4740": {
    answer:
      "Event 4740 shows that a user account was locked out after too many failed logons. On a domain, the PDC emulator logs it.",
    check: [
      "TargetUserName: the locked account.",
      "TargetDomainName: here it holds the caller computer name, the host that sent the bad passwords.",
      "Find the 4625 or 4771 failures from that host to see the source process or service.",
      "Many lockouts in a short time can show password spraying.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4625", "security/4771", "security/4776"],
  },
  "security/4768": {
    answer:
      "Event 4768 shows that a domain controller received a request for a Kerberos ticket-granting ticket (TGT). It is the Kerberos logon on the DC.",
    attackerUse:
      "PreAuthType 0 shows an account without pre-authentication (AS-REP roasting). Status 0x6 for many names shows user enumeration. RC4 (0x17) tickets in an AES domain are suspicious.",
    check: [
      "TargetUserName and IpAddress: the account and the client that asked.",
      "Status: 0x0 success, 0x6 unknown user name, 0x12 account disabled, locked or expired.",
      "TicketEncryptionType: 0x12 AES256, 0x17 RC4.",
      "PreAuthType: 0 means no pre-authentication.",
    ],
    enable: AUDIT_KERBEROS_TGT,
    related: [
      "security/4769",
      "security/4770",
      "security/4771",
      "security/4624",
    ],
  },
  "security/4769": {
    answer:
      "Event 4769 shows that a domain controller received a request for a Kerberos service ticket, for access to a service such as CIFS, HTTP or MSSQL.",
    attackerUse:
      "Kerberoasting (MITRE T1558.003): one account requests RC4 (0x17) tickets for many user service accounts in a short time.",
    check: [
      "ServiceName: the service account. Names that end in $ are computers and are normal.",
      "TargetUserName and IpAddress: who asked and from which host.",
      "TicketEncryptionType: 0x17 RC4 for a user service account is the Kerberoasting signal.",
      "Status: 0x0 success, 0x1B and 0x20 relate to ticket and delegation problems.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Account Logon > Audit Kerberos Service Ticket Operations on the domain controllers.",
    related: ["security/4768", "security/4770", "security/4624"],
  },
  "security/4776": {
    answer:
      "Event 4776 shows an NTLM credential check. The domain controller logs it for domain accounts, the local host for local accounts.",
    attackerUse:
      "Many failures from one workstation show NTLM brute force or spraying. NTLM logons where Kerberos is expected can show pass-the-hash.",
    check: [
      "TargetUserName: the account that was checked.",
      "Workstation: the source computer name. There is no IP address in this event.",
      "Status: 0x0 success, 0xC000006A wrong password, 0xC0000064 unknown user, 0xC0000234 locked out.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Account Logon > Audit Credential Validation.",
    related: ["security/4624", "security/4625", "security/4740"],
  },
  "security/4798": {
    answer:
      "Event 4798 shows that a process listed the local groups of a user account. It is a sign of account discovery.",
    attackerUse:
      "Commands such as net user <name> and tools such as SharpHound and PowerView log 4798 (MITRE T1087).",
    check: [
      "CallerProcessName: net.exe, powershell.exe or an unknown binary is worth a look. Explorer and mmc are normal.",
      "TargetUserName: the account that was queried.",
      "SubjectUserName: the account that ran the query.",
      "Many 4798 events in seconds show automated enumeration.",
    ],
    enable: AUDIT_SECURITY_GROUP_MANAGEMENT,
    related: ["security/4799", "security/4688"],
  },
  "security/4799": {
    answer:
      "Event 4799 shows that a process listed the members of a security-enabled local group, such as Administrators.",
    attackerUse:
      "net localgroup administrators and tools such as BloodHound log 4799 during discovery (MITRE T1069.001).",
    check: [
      "CallerProcessName: filter out normal callers such as svchost and VSSVC, then look at the rest.",
      "TargetUserName: the group that was listed.",
      "SubjectUserName: the account that ran the query.",
    ],
    enable: AUDIT_SECURITY_GROUP_MANAGEMENT,
    related: ["security/4798", "security/4732", "security/4688"],
  },
  "security/5136": {
    answer:
      "Event 5136 shows that an Active Directory object was modified. It records the attribute, the new value and the account that made the change.",
    attackerUse:
      "Shows GPO changes (gPCFileSysPath), resource-based delegation (msDS-AllowedToActOnBehalfOfOtherIdentity), new SPNs for targeted Kerberoasting and ACL changes on AdminSDHolder.",
    check: [
      "ObjectDN: the AD object that changed.",
      "AttributeLDAPDisplayName and AttributeValue: what changed and its value.",
      "OperationType: %%14674 value added, %%14675 value deleted. A change logs a pair with the same OpCorrelationID.",
      "SubjectUserName: the account that made the change.",
    ],
    enable:
      "On domain controllers, turn on Advanced Audit Policy > DS Access > Audit Directory Service Changes, and set auditing (SACL) on the objects to watch.",
    related: ["security/4738", "security/4742", "security/4728"],
  },
  "security/5140": {
    answer:
      "Event 5140 shows that an account accessed a network share. Windows logs it once per session, at the first access.",
    attackerUse:
      "Access to ADMIN$, C$ or IPC$ from a workstation is a lateral movement sign: PsExec, Impacket and remote service creation all use them.",
    check: [
      "ShareName: \\\\*\\ADMIN$, \\\\*\\C$ and \\\\*\\IPC$ matter most.",
      "IpAddress: the source host.",
      "SubjectUserName: the account that accessed the share.",
      "Use 5145 for the file and named pipe names.",
    ],
    enable: AUDIT_DETAILED_FILE_SHARE,
    related: ["security/5145", "security/4624", "security/4697", "system/7045"],
  },
  "security/5145": {
    answer:
      "Event 5145 shows each check of access to a file, folder or named pipe on a network share. It gives the name of the target object.",
    attackerUse:
      "PsExec copies PSEXESVC.exe to ADMIN$. Remote tools open named pipes such as svcctl, samr, lsarpc and atsvc on IPC$.",
    check: [
      "ShareName and RelativeTargetName: the share and the file or pipe.",
      "IpAddress and SubjectUserName: the source host and account.",
      "AccessList: WriteData shows a file was written to the share.",
      "It is very noisy. Filter on admin shares and executable files.",
    ],
    enable: AUDIT_DETAILED_FILE_SHARE,
    related: ["security/5140", "security/4697", "system/7045"],
  },
  "security/5379": {
    answer:
      "Event 5379 shows that a process read credentials from Windows Credential Manager. Normal programs such as Edge, Outlook and OneDrive log it often.",
    attackerUse:
      "Credential theft from the Windows vault (MITRE T1555.004) logs 5379 from an unusual process, often with an enumerate operation that returns many credentials.",
    check: [
      "ClientProcessId: find the process name with 4688 or Sysmon event 1 at the same time.",
      "ReadOperation: %%8100 means credentials were enumerated, not read one at a time.",
      "CountOfCredentialsReturned: a high number from one call is a lead.",
      "TargetName: the stored credential that was read.",
    ],
    enable: AUDIT_USER_ACCOUNT_MANAGEMENT,
    related: ["security/4688", "security/4624", "sysmon/1"],
  },
  "security/6416": {
    answer:
      "Event 6416 shows that Windows recognized a new external device, such as a USB drive, phone or network adapter.",
    attackerUse:
      "Data theft on removable media starts with a USB device that was connected. Compare the device time with file access times.",
    check: [
      "DeviceDescription and ClassName: the type of device.",
      "DeviceId: USB\\VID_xxxx&PID_xxxx gives the vendor and product.",
      "Correlate with partition-diagnostic/1006 and the USBSTOR registry keys.",
    ],
    enable:
      "Turn on Advanced Audit Policy > Detailed Tracking > Audit PNP Activity (Success).",
    related: [
      "partition-diagnostic/1006",
      "kernel-pnp-configuration/400",
      "kernel-pnp-configuration/410",
    ],
  },
  "system/104": {
    answer:
      "Event 104 shows that an event log other than Security was cleared, such as System or Application. It records the log name and the account.",
    attackerUse:
      "Attackers clear logs to remove evidence (MITRE T1070.001), often all logs at once with wevtutil cl.",
    check: [
      "Channel: the log that was cleared.",
      "SubjectUserName: the account that cleared it.",
      "Several 104 events in one second show a script that clears all logs.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["security/1102", "security/1100"],
  },
  "system/1074": {
    answer:
      "Event 1074 shows that a process or a user started a shutdown or restart. It records the process, the account and the reason.",
    attackerUse:
      "Ransomware reboots hosts into safe mode, and some tools restart after they install drivers or services.",
    check: [
      "The process: shutdown.exe, wmiprvse.exe or an unknown binary.",
      "The user account that started the shutdown.",
      "The shutdown type (restart or power off) and the reason code.",
      "Look for system/6006 and 6005 for the stop and start times.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/6006", "system/6005", "system/13"],
  },
  "system/7001": {
    answer:
      "System event 7001 from Winlogon records a user logon, with the user SID. Event 7002 records the logoff.",
    check: [
      "UserSid: resolve it to a user name with the SAM or the ProfileList registry key.",
      "It is in the System log, so it is still there when the Security log was cleared or rolled over.",
      "Pair with 7002 to get the session length.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/7002", "security/4624", "security/4634"],
  },
  "system/7034": {
    answer:
      "Event 7034 shows that a service stopped unexpectedly, without a stop request. It records the service name and how many times it happened.",
    attackerUse:
      "A security product service that crashes can show tampering. Many crashes of a service after an exploit attempt can show a failed attack.",
    check: [
      "The service name and the count of crashes.",
      "Look for Application event 1000 for the faulting module.",
      "Look for 7045 or 7040 changes to the same service.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/7036", "system/7040", "application/1000"],
  },
  "system/7035": {
    answer:
      "Event 7035 shows that the Service Control Manager sent a start or stop control to a service. Recent Windows versions rarely log it, so use 7036 instead.",
    check: [
      "The service name and the control: start or stop.",
      "On older systems it also has the account that sent the control.",
      "Use 7036 for the state change and 7045 for new services.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/7036", "system/7045", "system/7040"],
  },
  "system/7036": {
    answer:
      "Event 7036 shows that a service entered the running or stopped state. It has no account, only the service name and the new state.",
    attackerUse:
      "Shows PSEXESVC or a new malicious service in the running state, and security, backup or VSS services that were stopped before ransomware ran.",
    check: [
      "param1: the display name of the service.",
      "param2: the new state, running or stopped.",
      "Look for 7045 before a new service starts for the first time.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/7045", "system/7040", "system/7034", "security/4697"],
  },
  "system/7040": {
    answer:
      "System event ID 7040 records a change to a service’s start type. Compare the old and new settings and check event 7036 for a change in state.",
    attackerUse:
      "Attackers disable Windows Defender, Windows Update or backup services before ransomware. BITS and Windows Modules Installer changes are normal noise.",
    check: [
      "The service name and the old and new start type.",
      "Changes to 'disabled' for security services are the main lead.",
      "Look for 7036 stopped events for the same service.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["system/7036", "system/7045", "windows-defender/5001"],
  },
  "system/7045": {
    answer:
      "Event 7045 shows that a new service was installed. It records the service name, the image path, the start type and the account. Windows logs it by default.",
    attackerUse:
      "PsExec, Impacket, Cobalt Strike and many ransomware families install a service for remote execution or persistence (MITRE T1543.003).",
    check: [
      "ImagePath: cmd /c, powershell -enc, %COMSPEC%, ADMIN$ or Temp paths are suspicious.",
      "ServiceName: random strings or PSEXESVC.",
      "StartType: demand start for one-time execution, auto start for persistence.",
      "AccountName: LocalSystem for most malicious services.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["security/4697", "system/7036", "security/5145", "security/4624"],
  },
  "sysmon/1": {
    answer:
      "Sysmon event 1 logs each process creation with the command line, hashes, parent process and user. It gives more data than Security event 4688.",
    check: [
      "Image and CommandLine: what ran and how.",
      "ParentImage and ParentCommandLine: what started it.",
      "Hashes: check them against threat intelligence.",
      "ProcessGuid: links the process to Sysmon network, file and registry events.",
      "IntegrityLevel and User: the privilege level of the process.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/3", "sysmon/11", "sysmon/22", "security/4688"],
  },
  "sysmon/3": {
    answer:
      "Sysmon event 3 logs a TCP or UDP network connection with the process that made it, the source and the destination.",
    attackerUse:
      "Shows command and control connections, and lateral movement from powershell.exe, rundll32.exe or other unusual programs.",
    check: [
      "Image: the process that connected.",
      "DestinationIp, DestinationPort and DestinationHostname.",
      "Initiated: true for outbound connections.",
      "ProcessGuid: link to the process creation in event 1.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/1", "sysmon/22", "security/5156"],
  },
  "sysmon/19": {
    answer:
      "Sysmon event ID 19 records a WMI event filter. Its query defines the condition that Windows monitors, such as a change to a system property.",
    check: [
      "EventNamespace and Query: identify which WMI objects the filter watches and the condition they must meet.",
      "Operation, User and UtcTime: check who changed the filter and when.",
      "Name: look for this name in the Filter path in Sysmon event 21 to see which consumer the filter connects to.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/21", "sysmon/20"],
  },
  "sysmon/20": {
    answer:
      "Sysmon event ID 20 records a WMI event consumer. It describes the action the consumer is set to take when it receives an event.",
    check: [
      "Type and Destination: identify the kind of consumer and its configured action. Registration alone does not show that the action ran.",
      "Operation, User and UtcTime: check who changed the consumer and when.",
      "Name: match it to the Consumer path in Sysmon event 21 on the same host. Follow the Filter path to event 19 to find the condition.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/21", "sysmon/19"],
  },
  "sysmon/21": {
    answer:
      "Sysmon event ID 21 records the link between a WMI event filter and a consumer. The filter defines when to act. The consumer defines what to do.",
    check: [
      "Operation, User and UtcTime: check whether the binding was created or removed, by whom and when.",
      "Filter: match the name in this path to Sysmon event 19 on the same host to read the filter query.",
      "Consumer: match the name in this path to Sysmon event 20 to find the configured action. The filter and consumer can have different names.",
      "Execution: a binding does not prove that the condition occurred or the action ran. For a command-line consumer, check process creation events for the program named in event 20.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/19", "sysmon/20", "wmi-activity/5861", "sysmon/1"],
  },
  "sysmon/22": {
    answer:
      "Sysmon event ID 22 records a DNS query. Check Image for the process, QueryName for the requested domain and QueryResults for the answer.",
    attackerUse:
      "Shows malware that resolves command and control domains, and DNS tunneling with long or random subdomains.",
    check: [
      "QueryName: the domain name that was resolved.",
      "Image: the process that asked.",
      "QueryResults: the IP addresses in the answer.",
    ],
    enable: SYSMON_CONFIG,
    related: ["sysmon/1", "sysmon/3"],
  },
  "terminalservices-localsessionmanager/21": {
    answer:
      "Event 21 shows a successful Remote Desktop session logon. It records the user, the session ID and the source IP address.",
    check: [
      "User: the account that logged on.",
      "Source Network Address: the client IP. LOCAL means a console logon.",
      "SessionID: use it to find the 23, 24 and 25 events of the same session.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "terminalservices-localsessionmanager/24",
      "terminalservices-localsessionmanager/25",
      "terminalservices-localsessionmanager/23",
      "terminalservices-remoteconnectionmanager/1149",
      "security/4624",
    ],
  },
  "terminalservices-localsessionmanager/24": {
    answer:
      "Event 24 shows that a Remote Desktop session was disconnected. The session can still run and be reconnected later.",
    check: [
      "User, SessionID and Source Network Address.",
      "Look for 25 (reconnect) or 23 (logoff) for the same session.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "terminalservices-localsessionmanager/21",
      "terminalservices-localsessionmanager/25",
      "terminalservices-localsessionmanager/23",
    ],
  },
  "terminalservices-localsessionmanager/25": {
    answer:
      "Event 25 shows that a user reconnected to an existing Remote Desktop session. It records the source IP of the new connection.",
    check: [
      "Source Network Address: it can differ from the IP of the first logon.",
      "SessionID: link it to the original 21 logon event.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "terminalservices-localsessionmanager/21",
      "terminalservices-localsessionmanager/24",
      "security/4624",
    ],
  },
  "terminalservices-remoteconnectionmanager/1149": {
    answer:
      "Event 1149 shows that a Remote Desktop client passed network level authentication. It records the user and the source IP, but it does not prove a full logon.",
    check: [
      "User, Domain and Source Network Address.",
      "Confirm the logon with security/4624 type 10 and LocalSessionManager event 21.",
      "This log often keeps RDP history longer than the Security log.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "terminalservices-localsessionmanager/21",
      "security/4624",
      "terminalservices-rdpclient/1026",
    ],
  },
  "windows-defender/1006": {
    answer:
      "Event 1006 shows that the Microsoft Defender engine found malware or unwanted software, on older Defender versions. Current versions log event 1116.",
    check: [
      "The threat name, the file path and the scan type.",
      "Look for the action and its result in the next events.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["windows-defender/1116", "windows-defender/1117"],
  },
  "windows-defender/1116": {
    answer:
      "Event 1116 shows that Microsoft Defender detected malware or unwanted software. It records the threat name, the file path and the process.",
    check: [
      "Threat Name and Severity Name: what Defender found.",
      "Path: the file or the process memory that triggered the detection.",
      "Process Name and Detection User: what ran it and as which account.",
      "Look for 1117 to see if Defender removed it or failed.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "windows-defender/1117",
      "windows-defender/5001",
      "windows-defender/5007",
    ],
  },
  "windows-defender/1117": {
    answer:
      "Event 1117 shows the action Microsoft Defender took on a detection, such as quarantine or remove, and whether it worked.",
    check: [
      "Action Name: quarantine, remove or allow.",
      "Error Code: anything other than 0x00000000 means the action failed and the threat can still be there.",
      "Match the Threat Name and Path with the 1116 detection.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["windows-defender/1116", "windows-defender/5007"],
  },
  "windows-defender/5001": {
    answer:
      "Defender event ID 5001 records real-time protection turning off. Check event 5007 for configuration changes and 5000 for protection resuming.",
    attackerUse:
      "Attackers disable real-time protection before they run their tools (MITRE T1562.001), often with Set-MpPreference or a registry change.",
    check: [
      "The time: compare it with logons and process starts just before.",
      "Look for powershell/4104 with Set-MpPreference -DisableRealtimeMonitoring.",
      "Look for 5007 configuration changes at the same time.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["windows-defender/5007", "powershell/4104", "system/7040"],
  },
  "windows-defender/5007": {
    answer:
      "Event 5007 shows that the Microsoft Defender configuration changed. It records the old and new registry value.",
    attackerUse:
      "Attackers add exclusions so Defender ignores their folder, process or file type. The new value shows the excluded path.",
    check: [
      "New Value: paths that contain Exclusions\\Paths, Exclusions\\Processes or Exclusions\\Extensions.",
      "Changes to DisableRealtimeMonitoring or DisableAntiSpyware.",
      "Look for powershell/4104 with Add-MpPreference -ExclusionPath.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "windows-defender/5001",
      "windows-defender/1116",
      "powershell/4104",
    ],
  },
  "windows-powershell/400": {
    answer:
      "Event 400 shows that a PowerShell engine started. The HostApplication field holds the full command line of the session.",
    attackerUse:
      "EngineVersion 2.0 on a host with PowerShell 5 shows a downgrade attack to avoid script block logging and AMSI. -enc and -w hidden in HostApplication are suspicious.",
    check: [
      "HostApplication: the command line, including -EncodedCommand values.",
      "EngineVersion: 2.0 means a downgrade.",
      "HostId: the same value in event 403 marks the end of the session.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "windows-powershell/403",
      "windows-powershell/800",
      "powershell/4104",
    ],
  },
  "windows-powershell/403": {
    answer:
      "Event 403 shows that a PowerShell engine stopped. With the matching 400 event it gives the length of the session.",
    check: [
      "HostId: the same value as in the 400 start event.",
      "HostApplication: the command line of the session.",
      "A very short session with -enc in the command line is typical for one-line payloads.",
    ],
    enable: ALWAYS_LOGGED,
    related: [
      "windows-powershell/400",
      "windows-powershell/800",
      "powershell/4104",
    ],
  },
  "windows-powershell/800": {
    answer:
      "Event 800 shows pipeline execution details in the Windows PowerShell log: the commands and their parameters, from module logging.",
    check: [
      "The command and parameter bindings in the event data.",
      "HostApplication: the command line of the session.",
      "Correlate with powershell/4103 and 4104 in the Operational log.",
    ],
    enable: MODULE_LOGGING,
    related: ["powershell/4103", "powershell/4104", "windows-powershell/400"],
  },
  "wmi-activity/5857": {
    answer:
      "Event 5857 shows that a WMI provider DLL was loaded by wmiprvse.exe. It records the provider name and the DLL path.",
    check: [
      "ProviderPath: a DLL outside System32 or with an unusual name.",
      "ProcessID: the wmiprvse.exe process that loaded it.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["wmi-activity/5858", "wmi-activity/5861"],
  },
  "wmi-activity/5858": {
    answer:
      "Event 5858 shows a WMI operation that failed. It records the query, the client process and the client machine.",
    attackerUse:
      "Remote WMI execution and discovery from another host show a ClientMachine that is not the local host.",
    check: [
      "Operation: the WMI query or method.",
      "ClientMachine: the host that sent the request.",
      "ClientProcessId and User: the process and account.",
      "ResultCode: the error, for example 0x80041032 (call canceled).",
    ],
    enable: ALWAYS_LOGGED,
    related: ["wmi-activity/5857", "wmi-activity/5860", "wmi-activity/5861"],
  },
  "wmi-activity/5860": {
    answer:
      "Event 5860 shows that a temporary WMI event consumer was registered. It stays only while the process that registered it runs.",
    check: [
      "Query: the WQL event filter, for example a process start trigger.",
      "PossibleCause and the process ID of the registering process.",
      "Temporary consumers are used by monitoring tools and by in-memory malware.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["wmi-activity/5861", "wmi-activity/5857"],
  },
  "wmi-activity/5861": {
    answer:
      "Event 5861 shows that a permanent WMI event consumer was bound to a filter. It survives reboot and is a known persistence method.",
    attackerUse:
      "WMI event subscription persistence (MITRE T1546.003): a CommandLineEventConsumer or ActiveScriptEventConsumer runs a payload when the filter fires.",
    check: [
      "Namespace: usually root\\subscription.",
      "ESS: the event filter query, for example a time or logon trigger.",
      "CONSUMER: the consumer type and the command or script it runs.",
    ],
    enable: ALWAYS_LOGGED,
    related: ["wmi-activity/5860", "wmi-activity/5857", "sysmon/21"],
  },
};

let validatedInsights: Map<string, EventLogInsight> | undefined;

function validateInsightSlugs(knownSlugs: Set<string>) {
  for (const [slug, insight] of Object.entries(INSIGHTS)) {
    if (!knownSlugs.has(slug)) {
      throw new Error(`Event log insight for unknown event "${slug}"`);
    }
    for (const related of insight.related) {
      if (!knownSlugs.has(related)) {
        throw new Error(
          `Event log insight "${slug}" links to unknown event "${related}"`
        );
      }
    }
  }
}

function getValidatedInsights(): Map<string, EventLogInsight> {
  if (!validatedInsights) {
    validateInsightSlugs(
      new Set(loadEventLogEvents().map((event) => event.slug))
    );
    validatedInsights = new Map(Object.entries(INSIGHTS));
  }
  return validatedInsights;
}

export function getEventLogInsight(slug: string): EventLogInsight | undefined {
  return getValidatedInsights().get(slug);
}

export function getRelatedInsightEvents(
  insight: EventLogInsight
): EventLogEvent[] {
  return insight.related.flatMap((slug) => getEventBySlug(slug) ?? []);
}

const THIN_EVENT_MAX_FIELDS = 1;

export function isThinEventLogEvent(event: EventLogEvent): boolean {
  if (getEventLogInsight(event.slug)) {
    return false;
  }
  const mostFields = Math.max(0, ...event.maps.map((map) => map.fields.length));
  const hasContext = event.maps.some(
    (map) => map.notes.length > 0 || map.references.length > 0
  );
  return mostFields <= THIN_EVENT_MAX_FIELDS && !hasContext && !event.summary;
}
