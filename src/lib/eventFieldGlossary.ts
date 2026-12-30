interface EventFieldInfo {
  eventId?: number;
  /** One or two short sentences: what the field holds and why an analyst cares. */
  meaning: string;
  /** Optional code -> meaning table, e.g. LogonType "10" -> "RemoteInteractive: RDP or Remote Assistance". */
  values?: [string, string][];
}

type ValueTable = [string, string][];

// Hex codes use the form that Event Viewer shows. Raw XML can use lower case.

const YES_NO: ValueTable = [
  ["%%1842", "Yes"],
  ["%%1843", "No"],
];

const LOGON_TYPES: ValueTable = [
  ["0", "System: used only by the System account, for example at startup"],
  ["2", "Interactive: a user logged on at the console"],
  [
    "3",
    "Network: logon from the network, for example SMB or a remote management tool",
  ],
  ["4", "Batch: a scheduled task or batch job ran for the user"],
  ["5", "Service: the Service Control Manager started a service"],
  ["7", "Unlock: a user unlocked the workstation"],
  [
    "8",
    "NetworkCleartext: network logon where the password reached the authentication package unhashed",
  ],
  [
    "9",
    "NewCredentials: the caller cloned its token and set new credentials for outbound connections, as runas /netonly does",
  ],
  ["10", "RemoteInteractive: RDP or Remote Assistance"],
  [
    "11",
    "CachedInteractive: logon with cached credentials, the domain controller was not contacted",
  ],
  [
    "12",
    "CachedRemoteInteractive: RDP logon with cached credentials, used for internal auditing",
  ],
  ["13", "CachedUnlock: workstation unlock with cached credentials"],
];

const NTSTATUS_CODES: ValueTable = [
  ["0xC000005E", "No logon server was available for the logon request"],
  ["0xC0000064", "The user name does not exist"],
  ["0xC000006A", "The user name is correct but the password is wrong"],
  [
    "0xC000006D",
    "Logon failure: bad user name or bad authentication information. Read SubStatus for the exact cause",
  ],
  ["0xC000006E", "An account restriction stopped the logon"],
  ["0xC000006F", "Logon outside the hours that the account allows"],
  ["0xC0000070", "Logon from a workstation that the account may not use"],
  ["0xC0000071", "The password has expired"],
  ["0xC0000072", "The account is disabled"],
  [
    "0xC0000133",
    "The clock of this computer and the domain controller differ too much",
  ],
  [
    "0xC000015B",
    "The user does not have the right for this logon type on this computer",
  ],
  ["0xC000018C", "The trust relationship with the domain failed"],
  ["0xC0000192", "The Netlogon service was not started"],
  ["0xC0000193", "The account has expired"],
  ["0xC0000224", "The user must change the password at next logon"],
  ["0xC0000234", "The account is locked out"],
  [
    "0xC0000371",
    "The local account store has no secret material for the account",
  ],
  ["0xC0000413", "An authentication firewall blocked the logon"],
];

const KERBEROS_RESULT_CODES: ValueTable = [
  ["0x6", "KDC_ERR_C_PRINCIPAL_UNKNOWN: the account name does not exist"],
  [
    "0x7",
    "KDC_ERR_S_PRINCIPAL_UNKNOWN: the domain controller cannot find the service name",
  ],
  [
    "0xC",
    "KDC_ERR_POLICY: a logon restriction applies, such as workstation, smart card or logon hours",
  ],
  ["0xE", "KDC_ERR_ETYPE_NOTSUPP: the encryption type is not supported"],
  [
    "0x10",
    "KDC_ERR_PADATA_TYPE_NOSUPP: smart card logon problem, often a certificate issue. Logged in 4771",
  ],
  [
    "0x12",
    "KDC_ERR_CLIENT_REVOKED: the account is disabled, expired or locked out",
  ],
  ["0x17", "KDC_ERR_KEY_EXPIRED: the password has expired"],
  ["0x18", "KDC_ERR_PREAUTH_FAILED: the password is wrong. Logged in 4771"],
  [
    "0x1F",
    "KRB_AP_ERR_BAD_INTEGRITY: the integrity check on the decrypted field failed",
  ],
  [
    "0x20",
    "KRB_AP_ERR_TKT_EXPIRED: the ticket has expired. This is often harmless",
  ],
  ["0x25", "KRB_AP_ERR_SKEW: the clock difference is too large"],
];

const STATUS_CODES: ValueTable = [
  [
    "0x0",
    "Success, or no error. In event 4689, the process exited with code 0",
  ],
  ...NTSTATUS_CODES,
  ...KERBEROS_RESULT_CODES,
];

const KERBEROS_ENCRYPTION_TYPES: ValueTable = [
  [
    "0x1",
    "DES-CBC-CRC: weak, off by default since Windows 7 and Server 2008 R2",
  ],
  [
    "0x3",
    "DES-CBC-MD5: weak, off by default since Windows 7 and Server 2008 R2",
  ],
  ["0x11", "AES128-CTS-HMAC-SHA1-96"],
  ["0x12", "AES256-CTS-HMAC-SHA1-96: the normal type on current Windows"],
  [
    "0x17",
    "RC4-HMAC: weak. In a service ticket (4769) for a user service account, this can mean Kerberoasting",
  ],
  ["0x18", "RC4-HMAC-EXP: old export-grade RC4"],
  ["0xFFFFFFFF", "No ticket was issued. This value appears in failure events"],
];

const KERBEROS_PREAUTH_TYPES: ValueTable = [
  [
    "0",
    "No pre-authentication. An account with this setting is open to AS-REP roasting",
  ],
  ["2", "PA-ENC-TIMESTAMP: normal password authentication"],
  ["15", "PA-PK-AS-REP_OLD: smart card logon"],
  ["16", "PA-PK-AS-REQ: smart card logon request"],
  ["17", "PA-PK-AS-REP: smart card logon"],
  ["138", "PA-ENCRYPTED-CHALLENGE: Kerberos armoring (FAST)"],
  ["-", "Failure event"],
];

const KERBEROS_TICKET_OPTIONS: ValueTable = [
  ["0x40810010", "Forwardable, Renewable, Canonicalize, Renewable-ok"],
  ["0x40810000", "Forwardable, Renewable, Canonicalize"],
  [
    "0x60810010",
    "Forwardable, Forwarded, Renewable, Canonicalize, Renewable-ok",
  ],
];

const IMPERSONATION_LEVELS: ValueTable = [
  [
    "%%1832",
    "Identification: the server can read the client identity but cannot act as the client",
  ],
  [
    "%%1833",
    "Impersonation: the server can act as the client on the local system. This is the most common level",
  ],
  ["%%1840", "Delegation: the server can act as the client on remote systems"],
];

const TOKEN_ELEVATION_TYPES: ValueTable = [
  [
    "%%1936",
    "Type 1: full token. UAC is off, or the account is the built-in Administrator, a service or SYSTEM",
  ],
  [
    "%%1937",
    "Type 2: elevated token. The user chose Run as administrator, or the program requires it",
  ],
  [
    "%%1938",
    "Type 3: limited token. Administrator rights are removed. This is the normal UAC token",
  ],
];

const MANDATORY_LABELS: ValueTable = [
  ["S-1-16-0", "Untrusted"],
  ["S-1-16-4096", "Low integrity"],
  ["S-1-16-8192", "Medium integrity"],
  ["S-1-16-8448", "Medium plus integrity"],
  ["S-1-16-12288", "High integrity"],
  ["S-1-16-16384", "System integrity"],
  ["S-1-16-20480", "Protected process"],
];

const FAILURE_REASONS: ValueTable = [
  ["%%2304", "An error occurred during logon"],
  ["%%2305", "The user account has expired"],
  ["%%2307", "Account locked out"],
  [
    "%%2308",
    "The user does not have the requested logon type on this computer",
  ],
  ["%%2309", "The password has expired"],
  ["%%2310", "Account currently disabled"],
  ["%%2311", "Logon outside the hours that the account allows"],
  ["%%2312", "The user may not log on at this computer"],
  ["%%2313", "Unknown user name or bad password"],
];

const SERVICE_TYPES: ValueTable = [
  ["0x1", "Kernel driver"],
  ["0x2", "File system driver"],
  ["0x10", "Win32 service in its own process"],
  ["0x20", "Win32 service that shares a process"],
  ["0x110", "Interactive Win32 service in its own process"],
  ["0x120", "Interactive Win32 service that shares a process"],
];

const SERVICE_START_TYPES: ValueTable = [
  ["0", "Boot"],
  ["1", "System"],
  ["2", "Automatic"],
  ["3", "Manual (demand)"],
  ["4", "Disabled"],
];

// SAM account flags. They differ from the userAccountControl attribute in AD.
const SAM_ACCOUNT_FLAGS: ValueTable = [
  ["0x1", "Account disabled"],
  ["0x4", "Password not required"],
  ["0x10", "Normal user account"],
  ["0x80", "Workstation trust account (computer)"],
  ["0x100", "Server trust account (domain controller)"],
  ["0x200", "Password does not expire"],
  ["0x400", "Account locked out"],
  ["0x800", "Encrypted text password allowed"],
  ["0x1000", "Smart card required"],
  ["0x2000", "Trusted for delegation"],
  ["0x4000", "Not delegated: the account is sensitive"],
  ["0x8000", "Use DES keys only"],
  ["0x10000", "Kerberos pre-authentication not required"],
  ["0x20000", "Password expired"],
  ["0x40000", "Trusted to authenticate for delegation"],
];

const PRIMARY_GROUP_IDS: ValueTable = [
  ["512", "Domain Admins"],
  ["513", "Domain Users"],
  ["514", "Domain Guests"],
  ["515", "Domain Computers"],
  ["516", "Domain Controllers"],
];

const WELL_KNOWN_GROUP_SIDS: ValueTable = [
  ["S-1-5-32-544", "Administrators"],
  ["S-1-5-32-545", "Users"],
  ["S-1-5-32-551", "Backup Operators"],
  ["S-1-5-32-555", "Remote Desktop Users"],
  ["S-1-5-32-580", "Remote Management Users"],
];

const FILE_ACCESS_BITS: ValueTable = [
  ["0x1", "ReadData or ListDirectory"],
  ["0x2", "WriteData or AddFile"],
  ["0x4", "AppendData, AddSubdirectory or CreatePipeInstance"],
  ["0x8", "ReadEA"],
  ["0x10", "WriteEA"],
  ["0x20", "Execute or Traverse"],
  ["0x40", "DeleteChild"],
  ["0x80", "ReadAttributes"],
  ["0x100", "WriteAttributes"],
  ["0x10000", "DELETE"],
  ["0x20000", "READ_CONTROL"],
  ["0x40000", "WRITE_DAC"],
  ["0x80000", "WRITE_OWNER"],
  ["0x100000", "SYNCHRONIZE"],
  ["0x1000000", "ACCESS_SYSTEM_SECURITY"],
];

const FILE_ACCESS_CODES: ValueTable = [
  ["%%4416", "ReadData or ListDirectory"],
  ["%%4417", "WriteData or AddFile"],
  ["%%4418", "AppendData, AddSubdirectory or CreatePipeInstance"],
  ["%%4419", "ReadEA"],
  ["%%4420", "WriteEA"],
  ["%%4421", "Execute or Traverse"],
  ["%%4422", "DeleteChild"],
  ["%%4423", "ReadAttributes"],
  ["%%4424", "WriteAttributes"],
  ["%%1537", "DELETE"],
  ["%%1538", "READ_CONTROL"],
  ["%%1539", "WRITE_DAC"],
  ["%%1540", "WRITE_OWNER"],
  ["%%1541", "SYNCHRONIZE"],
  ["%%1542", "ACCESS_SYSTEM_SECURITY"],
];

const OPERATION_TYPES: ValueTable = [
  ["%%1904", "Registry value created (4657)"],
  ["%%1905", "Existing registry value modified (4657)"],
  ["%%1906", "Registry value deleted (4657)"],
  ["%%14674", "Value added (5136)"],
  [
    "%%14675",
    "Value deleted (5136). A change shows as a delete event, then an add event",
  ],
];

const AUDIT_POLICY_CHANGES: ValueTable = [
  ["%%8448", "Success auditing removed"],
  ["%%8449", "Success auditing added"],
  ["%%8450", "Failure auditing removed"],
  ["%%8451", "Failure auditing added"],
];

const DS_SYNTAX_OIDS: ValueTable = [
  ["2.5.5.1", "Distinguished name of an object"],
  ["2.5.5.8", "Boolean"],
  ["2.5.5.9", "Integer or enumeration"],
  ["2.5.5.10", "Octet string"],
  ["2.5.5.11", "Time"],
  ["2.5.5.12", "Unicode string"],
  ["2.5.5.15", "Security descriptor"],
  ["2.5.5.16", "Large integer"],
  ["2.5.5.17", "SID"],
];

const TRUST_TYPES: ValueTable = [
  ["1", "Downlevel (Windows NT domain)"],
  ["2", "Uplevel (Active Directory domain)"],
  ["3", "MIT (non-Windows Kerberos realm)"],
  ["4", "DCE"],
];

const TRUST_DIRECTIONS: ValueTable = [
  ["1", "Inbound"],
  ["2", "Outbound"],
  ["3", "Bidirectional"],
];

const TRUST_ATTRIBUTES: ValueTable = [
  ["0x1", "Non-transitive"],
  ["0x2", "Uplevel only"],
  ["0x4", "Quarantined: SID filtering is on"],
  ["0x8", "Forest transitive"],
  ["0x10", "Cross organization"],
  ["0x20", "Within forest"],
  ["0x40", "Treat as external"],
];

const IP_PROTOCOLS: ValueTable = [
  ["1", "ICMP"],
  ["6", "TCP"],
  ["17", "UDP"],
  ["47", "GRE"],
  ["50", "ESP (IPsec)"],
  ["51", "AH (IPsec)"],
];

const NETWORK_DIRECTIONS: ValueTable = [
  ["%%14592", "Inbound"],
  ["%%14593", "Outbound"],
];

const PROCESS_ACCESS_MASKS: ValueTable = [
  ["0x1FFFFF", "PROCESS_ALL_ACCESS: full access to the process"],
  [
    "0x1410",
    "Query information, query limited information and read memory. Credential dumping tools often use this mask on LSASS. Some security software uses it too",
  ],
  [
    "0x1010",
    "Query limited information and read memory. Credential dumping tools often use this mask on LSASS. Some security software uses it too",
  ],
  ["0x1000", "PROCESS_QUERY_LIMITED_INFORMATION only"],
];

const SYSMON_EVENT_TYPES: ValueTable = [
  ["CreateKey", "Registry key created (event 12)"],
  ["DeleteKey", "Registry key deleted (event 12)"],
  ["DeleteValue", "Registry value deleted (event 12)"],
  ["SetValue", "Registry value set (event 13)"],
  ["RenameKey", "Registry key or value renamed (event 14)"],
  ["CreatePipe", "Named pipe created (event 17)"],
  ["ConnectPipe", "Named pipe connected (event 18)"],
  ["WmiFilterEvent", "WMI event filter (event 19)"],
  ["WmiConsumerEvent", "WMI event consumer (event 20)"],
  ["WmiBindingEvent", "WMI consumer bound to a filter (event 21)"],
];

const DNS_QUERY_STATUS: ValueTable = [
  ["0", "Success"],
  ["9003", "The name does not exist (NXDOMAIN)"],
  ["9501", "No records of the requested type"],
];

const DEFENDER_SCAN_PARAMETERS: ValueTable = [
  ["1", "Quick scan"],
  ["2", "Full scan"],
  ["3", "Custom scan"],
];

const FIREWALL_PROFILES: ValueTable = [
  ["1", "Domain"],
  ["2", "Private"],
  ["4", "Public"],
  ["2147483647", "All profiles"],
];

const SESSION_DISCONNECT_REASONS: ValueTable = [
  ["0", "No additional information. Often the user closed the RDP window"],
  ["5", "Another connection replaced the client connection"],
  ["11", "The user chose to disconnect"],
  ["12", "The user logged off"],
];

const GENERIC_FIELDS: Record<string, EventFieldInfo> = {
  SubjectUserSid: {
    meaning:
      "SID of the account that did the action. In logon events, it is often the computer or SYSTEM account that reports the logon. S-1-0-0 means no subject.",
  },
  SubjectUserName: {
    meaning:
      "Name of the account that did the action. In 4624, it is often the computer account (name ends with $) that reports the logon. Read TargetUserName for the user.",
  },
  SubjectDomainName: {
    meaning:
      "Domain or computer name of the subject account. For a local account, it holds the computer name. Well-known accounts such as LOCAL SERVICE show NT AUTHORITY.",
  },
  SubjectLogonId: {
    meaning:
      "Hex ID of the logon session of the subject. Join it to the TargetLogonId of the 4624 event that created the session. 0x3E7 is the SYSTEM session.",
  },
  TargetUserSid: {
    meaning:
      "SID of the account that the action applies to. In 4625 it is often S-1-0-0, so read TargetUserName. In 4688 it is S-1-0-0 when the process runs in the logon of its creator.",
  },
  TargetUserName: {
    meaning:
      "Name of the account that the action applies to. In 4624 and 4625, it is the account that logged on or tried to. In 4720 to 4738, it is the changed account. In 4776, it is the account that NTLM checked. In 4768, it is the account that asked for a ticket.",
  },
  TargetDomainName: {
    meaning:
      "Domain or computer name of the target account. For a local account, it holds the computer name.",
  },
  TargetSid: {
    meaning:
      "SID of the account or group that the change applies to. Group SIDs in the S-1-5-32 range are built-in local groups.",
    values: WELL_KNOWN_GROUP_SIDS,
  },
  TargetLogonId: {
    meaning:
      "Hex ID of a logon session. In 4624, it is the new session. Later events from the session carry it as SubjectLogonId (4672, 4688, 5145). Events 4634, 4647 and 4800 carry it as TargetLogonId.",
  },
  TargetLinkedLogonId: {
    meaning:
      "Logon ID of the paired logon session. A UAC split token links a limited session to its elevated session. 0x0 means no linked session.",
  },
  TargetOutboundUserName: {
    meaning:
      "User name for outbound network connections. Only set for logon type 9 (NewCredentials), for example runas /netonly. Other logons show '-'.",
  },
  TargetOutboundDomainName: {
    meaning:
      "Domain of the user for outbound network connections. Only set for logon type 9 (NewCredentials). Other logons show '-'.",
  },
  LogonType: {
    meaning:
      "How the user logged on. Types 3 and 10 show remote access. Types 4 and 5 should match a task or service account.",
    values: LOGON_TYPES,
  },
  LogonProcessName: {
    meaning:
      "Trusted logon process that handled the logon. Common names are User32 (console), NtLmSsp (NTLM), Kerberos, Negotiate, Advapi (LogonUser API), Seclogo (runas) and Schannel. Check unknown names.",
  },
  AuthenticationPackageName: {
    meaning:
      "Authentication package that checked the logon: NTLM, Kerberos or Negotiate. Negotiate picks Kerberos when it can. NTLM on a domain can mean a connection by IP address or a tool.",
  },
  WorkstationName: {
    meaning:
      "Name of the source computer. In NTLM, the client sends this name, so an attacker can set any value. Kerberos network logons often have no name.",
  },
  LogonGuid: {
    meaning:
      "GUID that links this event to a Kerberos service ticket request (4769) on the domain controller. All zeros means that Windows did not record it.",
  },
  TargetLogonGuid: {
    meaning:
      "LogonGuid of the account whose credentials were used. It links to Kerberos event 4769 on the domain controller. All zeros means that Windows did not record it.",
  },
  TransmittedServices: {
    meaning:
      "Services that took part in an S4U (Service for User) Kerberos logon. '-' means none. In 4769, it lists the SPNs of constrained delegation.",
  },
  LmPackageName: {
    meaning:
      "NTLM version that the logon used: NTLM V1, NTLM V2 or LM. It is only set for NTLM. NTLM V1 is weak and can mean an old client or a tool.",
  },
  KeyLength: {
    meaning:
      "Length of the NTLM session key, in bits. Normal NTLM shows 128. Kerberos always shows 0.",
  },
  ProcessId: {
    meaning:
      "Process ID, in hex, of the process that did the action. In 4624, it is the process that asked for the logon. Match it to NewProcessId in 4688. Windows reuses IDs, so also check the time.",
  },
  ProcessID: {
    meaning:
      "Process ID, in decimal, of the process that caused the event. Windows reuses IDs, so also check the time.",
  },
  ProcessName: {
    meaning:
      "Full path of the process executable. It can be '-' when no local process asked for the action, for example in network logons.",
  },
  IpAddress: {
    meaning:
      "Address of the source computer. IPv4 can appear as ::ffff:a.b.c.d. 127.0.0.1 or ::1 means the same computer. '-' means the logon had no network source.",
  },
  IpPort: {
    meaning:
      "Source port of the client. It is 0 for local and interactive logons. '-' means no port was recorded.",
  },
  ImpersonationLevel: {
    meaning:
      "How far the server can use the identity of the client. Most logons use Impersonation. Delegation is rare and lets a server act on other systems.",
    values: IMPERSONATION_LEVELS,
  },
  RestrictedAdminMode: {
    meaning:
      "Shows Yes when an RDP logon used Restricted Admin mode. It lets a user connect without sending a password, so an attacker can use a hash. '-' means not applicable.",
  },
  VirtualAccount: {
    meaning:
      "Yes when the account is a virtual account, for example a service account such as NT SERVICE\\name.",
    values: YES_NO,
  },
  ElevatedToken: {
    meaning:
      "Yes when the session has an elevated token with administrator rights. Use TargetLinkedLogonId to find the paired limited session.",
    values: YES_NO,
  },
  Status: {
    meaning:
      "Result code. 4625 and 4776 use an NTSTATUS value. 4768, 4769 and 4771 use a Kerberos error code. 4689 holds the process exit status. In 4768, codes 0x10 and 0x18 appear in 4771 instead.",
    values: STATUS_CODES,
  },
  SubStatus: {
    meaning:
      "More exact reason for a failed logon in 4625. With Status 0xC000006D, it tells a wrong password (0xC000006A) from an unknown user (0xC0000064).",
    values: NTSTATUS_CODES,
  },
  FailureReason: {
    meaning:
      "Text reason for a failed logon in 4625. The raw event holds a %% code, and Event Viewer shows the text.",
    values: FAILURE_REASONS,
  },
  TargetServerName: {
    meaning:
      "Name of the server for the explicit credentials in 4648. 'localhost' means the same computer.",
  },
  TargetInfo: {
    meaning:
      "Extra target data in 4648. It is often the same as TargetServerName. It can also hold a service name such as cifs/host.",
  },
  PrivilegeList: {
    meaning:
      "Privileges that the event involves, for example SeDebugPrivilege, SeBackupPrivilege or SeImpersonatePrivilege. In 4672, they are the sensitive privileges that the new logon received.",
  },
  EnabledPrivilegeList: {
    meaning:
      "Privileges that the process turned on in the token. '-' means none. SeDebugPrivilege or SeBackupPrivilege from an unusual process needs a check.",
  },
  DisabledPrivilegeList: {
    meaning:
      "Privileges that the process turned off in the token. '-' means none.",
  },
  NewProcessId: {
    meaning:
      "Process ID of the new process, in hex. Match it to ProcessId in other events and to the process ID in logs from other tools. Windows reuses IDs.",
  },
  NewProcessName: {
    meaning:
      "Full path of the executable of the new process. Check for unusual folders such as Temp, Public or AppData.",
  },
  CommandLine: {
    meaning:
      "Command line of the new process. It is empty unless the policy Include command line in process creation events is on.",
  },
  ParentProcessName: {
    meaning:
      "Full path of the process that started the new process. An Office or browser parent for a shell is a common attack pattern.",
  },
  TokenElevationType: {
    meaning:
      "Shows if UAC gave the new process a full, elevated or limited token. Type 2 on a workstation means that a user ran the program as administrator.",
    values: TOKEN_ELEVATION_TYPES,
  },
  MandatoryLabel: {
    meaning:
      "Integrity level of the new process. High and System levels have more rights than the user default of Medium.",
    values: MANDATORY_LABELS,
  },
  ServiceName: {
    meaning:
      "In 4697, the name of the installed service. In 4768, the service for the ticket request, normally krbtgt. In 4769, the account or computer that owns the requested service.",
  },
  ServiceSid: {
    meaning:
      "SID of the service account in a Kerberos ticket request. For krbtgt it ends with -502.",
  },
  ServiceFileName: {
    meaning:
      "Path and arguments of the service executable. Check for cmd.exe, PowerShell and files in user-writable folders.",
  },
  ServiceType: {
    meaning: "Type of the service in 4697, as a hex code.",
    values: SERVICE_TYPES,
  },
  ServiceStartType: {
    meaning:
      "How the service starts. Automatic services give persistence across reboots.",
    values: SERVICE_START_TYPES,
  },
  ServiceAccount: {
    meaning:
      "Account that the service runs as. LocalSystem has full rights on the computer.",
  },
  TaskName: {
    meaning:
      "Name of the scheduled task, with its folder path, for example \\Microsoft\\Windows\\Name. Attackers often use names that look like system tasks.",
  },
  TaskContent: {
    meaning:
      "XML definition of the task. Read the Actions section for the command and the Triggers section for the schedule. RunLevel HighestAvailable means elevated.",
  },
  TaskContentNew: {
    meaning:
      "XML definition of the task after the change. Compare it with the earlier definition.",
  },
  SamAccountName: {
    meaning:
      "Logon name of the account (pre-Windows 2000 name). '-' means this attribute did not change.",
  },
  DisplayName: {
    meaning:
      "Display name of the account. '-' means this attribute did not change.",
  },
  UserPrincipalName: {
    meaning:
      "User principal name (user@domain) of the account. '-' means this attribute did not change.",
  },
  HomeDirectory: {
    meaning:
      "Home folder of the account, often a UNC path. '-' means this attribute did not change.",
  },
  HomePath: {
    meaning:
      "Home folder path of the account. '-' means this attribute did not change.",
  },
  ProfilePath: {
    meaning:
      "Path to the profile of the account. '-' means this attribute did not change.",
  },
  ScriptPath: {
    meaning:
      "Logon script of the account. A new script runs code at each logon, so check changes. '-' means this attribute did not change.",
  },
  UserWorkstations: {
    meaning:
      "Computers from which the account may log on. '-' means this attribute did not change.",
  },
  PasswordLastSet: {
    meaning:
      "Time of the last password change. '-' means this attribute did not change.",
  },
  AccountExpires: {
    meaning:
      "Date when the account expires. '-' means this attribute did not change.",
  },
  PrimaryGroupId: {
    meaning:
      "RID of the primary group of the account. A value other than 513 for a user needs a check. '-' means this attribute did not change.",
    values: PRIMARY_GROUP_IDS,
  },
  AllowedToDelegateTo: {
    meaning:
      "SPNs that the account may delegate to (constrained delegation). '-' means no change. <value not set> means that the list is empty.",
  },
  OldUacValue: {
    meaning:
      "Account flags before the change, as a bit mask. These SAM flags differ from the AD userAccountControl values.",
    values: SAM_ACCOUNT_FLAGS,
  },
  NewUacValue: {
    meaning:
      "Account flags after the change, as a bit mask. Compare it with OldUacValue to see the flags that changed.",
    values: SAM_ACCOUNT_FLAGS,
  },
  UserAccountControl: {
    meaning:
      "List of flags that changed in userAccountControl, one line each. Watch for 'Don't Require Preauth', 'Trusted For Delegation' and 'Password Not Required'.",
  },
  UserParameters: {
    meaning:
      "Legacy attribute for Remote Desktop and dial-in settings. It shows '<value changed, but not displayed>' when those settings change.",
  },
  SidHistory: {
    meaning:
      "Old SIDs of the account from a domain move. '-' is normal. A value on an account that did not move can be SID history abuse.",
  },
  LogonHours: {
    meaning:
      "Hours when the account may log on. '-' means this attribute did not change.",
  },
  MemberName: {
    meaning:
      "Distinguished name of the account that joined or left the group. Check additions to privileged groups.",
  },
  MemberSid: {
    meaning: "SID of the account that joined or left the group.",
  },
  DnsHostName: {
    meaning: "DNS name of the computer account.",
  },
  ServicePrincipalNames: {
    meaning:
      "SPNs of the computer account. New SPNs on a user or computer account can prepare Kerberoasting or delegation.",
  },
  OldTargetUserName: {
    meaning: "Account name before the rename (4781).",
  },
  NewTargetUserName: {
    meaning: "Account name after the rename (4781).",
  },
  TicketOptions: {
    meaning:
      "Kerberos ticket flags, as a hex bit mask. 0x40810010 is a normal request.",
    values: KERBEROS_TICKET_OPTIONS,
  },
  TicketEncryptionType: {
    meaning:
      "Encryption type of the issued ticket. 0x17 (RC4) in a service ticket for a user service account can mean Kerberoasting. AES (0x11, 0x12) is normal.",
    values: KERBEROS_ENCRYPTION_TYPES,
  },
  PreAuthType: {
    meaning:
      "Kerberos pre-authentication type in a ticket request. 0 means that no pre-authentication was used.",
    values: KERBEROS_PREAUTH_TYPES,
  },
  CertIssuerName: {
    meaning:
      "Certificate authority that issued the smart card or PKINIT certificate. Empty for password logons.",
  },
  CertSerialNumber: {
    meaning:
      "Serial number of the smart card or PKINIT certificate. Empty for password logons.",
  },
  CertThumbprint: {
    meaning:
      "Thumbprint of the smart card or PKINIT certificate. Empty for password logons.",
  },
  PackageName: {
    meaning:
      "Authentication package that checked the credentials in 4776. It is always MICROSOFT_AUTHENTICATION_PACKAGE_V1_0 (NTLM).",
  },
  Workstation: {
    meaning:
      "Name of the computer that the NTLM client sent. The client controls this value, so do not trust it alone.",
  },
  AccountName: {
    meaning:
      "Name of the user whose Remote Desktop session changed (4778, 4779).",
  },
  AccountDomain: {
    meaning: "Domain of the user whose Remote Desktop session changed.",
  },
  LogonID: {
    meaning:
      "Hex ID of the logon session of the user. Join it to the 4624 event for the same session.",
  },
  SessionName: {
    meaning:
      "Session name of the Remote Desktop session, for example RDP-Tcp#12 or Console.",
  },
  ClientName: {
    meaning:
      "Name of the client computer. In 4778 and 4779, the RDP client sends it, so it can be false. In 6272 and 6273, it is the name of the RADIUS client.",
  },
  ClientAddress: {
    meaning:
      "IP address of the RDP client. Use it to find the source of the connection.",
  },
  CallerProcessId: {
    meaning:
      "Process ID, in hex, of the process that asked for the group data (4798, 4799).",
  },
  CallerProcessName: {
    meaning:
      "Path of the process that asked for local group data. Tools that map admin rights ask for this data on many accounts.",
  },
  PreviousTime: {
    meaning: "System time before the change in 4616.",
  },
  NewTime: {
    meaning:
      "System time after the change. A large jump can hide events or break log order.",
  },
  AuditPolicyChanges: {
    meaning:
      "Change to one audit subcategory. A removed success or failure setting can hide later activity, so check it.",
    values: AUDIT_POLICY_CHANGES,
  },
  SubcategoryGuid: {
    meaning:
      "GUID of the audit subcategory that changed. The auditpol /list /subcategory:* /v command shows the names.",
  },
  ObjectServer: {
    meaning:
      "Component that owns the object, for example Security or a service name.",
  },
  ObjectType: {
    meaning:
      "Kind of object, for example File, Key, Process, Token or SAM_DOMAIN. In 5140 and 5145, it is always File.",
  },
  ObjectName: {
    meaning:
      "Name of the object. For a registry key, the format is \\REGISTRY\\MACHINE\\... or \\REGISTRY\\USER\\SID\\....",
  },
  HandleId: {
    meaning:
      "Hex ID of the handle. Events 4656, 4657, 4658 and 4663 with the same ID, process and logon belong to one open object.",
  },
  AccessMask: {
    meaning:
      "Requested access, as a hex bit mask. Add the bits to read it. The low 16 bits depend on the object type. The table shows the file bits.",
    values: FILE_ACCESS_BITS,
  },
  AccessList: {
    meaning:
      "Requested access rights as %% codes. Event Viewer shows them as names.",
    values: FILE_ACCESS_CODES,
  },
  AccessReason: {
    meaning:
      "For each right, the rule or privilege that allowed or denied it, with the ACE in SDDL form.",
  },
  TransactionId: {
    meaning: "ID of the transaction for the object access, as a GUID.",
  },
  Properties: {
    meaning:
      "Properties or access rights that the operation used. In 4662, GUIDs 1131f6aa-..., 1131f6ad-... and 89e95b76-... are replication rights that DCSync uses.",
  },
  ObjectValueName: {
    meaning: "Name of the registry value that changed.",
  },
  OperationType: {
    meaning:
      "Kind of operation. In 4657, it is the registry value change. In 5136, it shows if a directory value was added or deleted.",
    values: OPERATION_TYPES,
  },
  OldValueType: {
    meaning:
      "Registry type of the value before the change, for example REG_SZ or REG_DWORD.",
  },
  NewValueType: {
    meaning:
      "Registry type of the value after the change, for example REG_SZ or REG_DWORD.",
  },
  OldValue: {
    meaning: "Registry value data before the change. Empty for a new value.",
  },
  NewValue: {
    meaning:
      "Registry value data after the change. Check run keys, service settings and security settings.",
  },
  ShareName: {
    meaning:
      "Name of the network share, in the form \\\\*\\name. ADMIN$, C$ and IPC$ are admin shares. Use of them from a workstation needs a check.",
  },
  ShareLocalPath: {
    meaning:
      "Local path of the share, in the form \\??\\C:\\path. It is empty for IPC$.",
  },
  RelativeTargetName: {
    meaning:
      "Path of the file or folder inside the share. '\\' means the share itself. On IPC$, it is a named pipe such as svcctl, atsvc or srvsvc, which remote service and task tools use.",
  },
  SessionId: {
    meaning:
      "Number of the Windows session. Session 0 is for services. Use it with the logon ID to follow a user session.",
  },
  Application: {
    meaning:
      "NT device path of the program, for example \\device\\harddiskvolume3\\path\\app.exe. The volume number maps to a drive letter.",
  },
  SourceAddress: {
    meaning:
      "Source IP address of the connection. 0.0.0.0 or :: means all addresses.",
  },
  SourcePort: {
    meaning: "Source port of the connection.",
  },
  DestAddress: {
    meaning:
      "Destination IP address of the connection. 0.0.0.0 or :: means all addresses.",
  },
  DestPort: {
    meaning: "Destination port of the connection.",
  },
  Protocol: {
    meaning:
      "Network protocol. Security events use the IP protocol number. Sysmon uses the name, for example tcp.",
    values: IP_PROTOCOLS,
  },
  Direction: {
    meaning: "Direction of the connection from the view of this computer.",
    values: NETWORK_DIRECTIONS,
  },
  FilterRTID: {
    meaning:
      "Run-time ID of the Windows Filtering Platform filter. The netsh wfp show filters command finds the filter.",
  },
  LayerRTID: {
    meaning:
      "Run-time ID of the filtering layer. The netsh wfp show state command finds the layer.",
  },
  DSName: {
    meaning: "Name of the Active Directory domain that holds the object.",
  },
  DSType: {
    meaning: "Type of directory service.",
    values: [["%%14676", "Active Directory Domain Services"]],
  },
  ObjectDN: {
    meaning:
      "Distinguished name of the directory object that changed. Changes to AdminSDHolder, domain roots and GPOs need extra care.",
  },
  ObjectGUID: {
    meaning:
      "GUID of the directory object. It never changes, even when the object is renamed or moved.",
  },
  ObjectClass: {
    meaning:
      "Class of the directory object, for example user, group, computer or groupPolicyContainer.",
  },
  AttributeLDAPDisplayName: {
    meaning:
      "Attribute that changed. Watch msDS-AllowedToActOnBehalfOfOtherIdentity, msDS-KeyCredentialLink, servicePrincipalName, gPLink, nTSecurityDescriptor and scriptPath.",
  },
  AttributeSyntaxOID: {
    meaning: "Data syntax of the attribute that changed.",
    values: DS_SYNTAX_OIDS,
  },
  AttributeValue: {
    meaning:
      "The value that was added or deleted, as OperationType shows. A change gives one delete event with the old value and one add event with the new value.",
  },
  OpCorrelationID: {
    meaning:
      "GUID that groups the directory events from one operation. Events 5136, 5137 and 5139 with the same ID belong together.",
  },
  AppCorrelationID: {
    meaning: "Not used. It is always '-'.",
  },
  OldObjectDN: {
    meaning: "Distinguished name of the object before the move or undelete.",
  },
  NewObjectDN: {
    meaning: "Distinguished name of the object after the move or undelete.",
  },
  DomainName: {
    meaning: "Name of the trusted domain in a trust change event.",
  },
  DomainSid: {
    meaning: "SID of the trusted domain in a trust change event.",
  },
  TdoType: {
    meaning: "Type of the trust.",
    values: TRUST_TYPES,
  },
  TdoDirection: {
    meaning: "Direction of the trust.",
    values: TRUST_DIRECTIONS,
  },
  TdoAttributes: {
    meaning: "Trust attributes, as a bit mask.",
    values: TRUST_ATTRIBUTES,
  },
  SidFilteringEnabled: {
    meaning:
      "Shows if SID filtering is on for the trust. SID filtering blocks SID history abuse across the trust.",
  },
  TargetName: {
    meaning: "Name of the stored credential that a process read (5379).",
  },
  ReadOperation: {
    meaning:
      "Kind of read on Credential Manager. An enumeration returns many credentials at once.",
  },
  CountOfCredentialsReturned: {
    meaning:
      "Number of credentials that the read returned. A high number from an unusual process can mean credential theft.",
  },
  ClientProcessId: {
    meaning:
      "Decimal ID of the process that read the credentials. Find its name in event 4688 or Sysmon event 1 at the same time.",
  },
  ProcessCreationTime: {
    meaning:
      "Start time of the client process. With the process ID, it identifies the process even after Windows reuses the ID.",
  },
  DeviceId: {
    meaning:
      "Device instance ID, for example USB\\VID_xxxx&PID_xxxx\\serial. Use it to track a removable device.",
  },
  DeviceDescription: {
    meaning: "Description of the device that Windows recognized.",
  },
  ClassId: {
    meaning: "GUID of the device setup class.",
  },
  ClassName: {
    meaning: "Name of the device setup class, for example DiskDrive or USB.",
  },
  VendorIds: {
    meaning: "Hardware IDs of the device. They include the vendor and product.",
  },
  CompatibleIds: {
    meaning:
      "Compatible IDs of the device. Windows uses them to pick a driver.",
  },
  LocationInformation: {
    meaning: "Port or hub location where the device is connected.",
  },
};

const SYSMON_FIELDS: Record<string, EventFieldInfo> = {
  RuleName: {
    meaning:
      "Name of the Sysmon rule that matched, from the configuration. It often holds ATT&CK tags such as technique_id=T1059. '-' means no name.",
  },
  UtcTime: {
    meaning:
      "UTC time when Sysmon saw the action. It can differ from the record time of the event.",
  },
  ProcessGuid: {
    meaning:
      "Unique ID of the process. It stays valid when Windows reuses the process ID. Use it to join Sysmon events of one process.",
  },
  ProcessId: {
    meaning:
      "Process ID, in decimal. Windows reuses IDs, so prefer ProcessGuid.",
  },
  Image: {
    meaning:
      "Full path of the process executable that did the action. Check for unusual folders and renamed system programs.",
  },
  User: {
    meaning:
      "Account that ran the process, as DOMAIN\\user. In WMI events, it is the account that registered the item.",
  },
  Hashes: {
    meaning:
      "File hashes as ALGORITHM=value pairs, separated by commas. The Sysmon configuration sets the algorithms (MD5, SHA1, SHA256, IMPHASH).",
  },
  Hash: {
    meaning: "Hash of the contents of the file stream.",
  },
  OriginalFileName: {
    meaning:
      "File name stored in the PE resources. It survives a rename, so a mismatch with Image can show a renamed tool.",
  },
  FileVersion: {
    meaning:
      "File version from the PE resources. The file author sets it, so it can be false or empty.",
  },
  Description: {
    meaning:
      "File description from the PE resources. The file author sets it, so it can be false or empty.",
  },
  Product: {
    meaning:
      "Product name from the PE resources. The file author sets it, so it can be false or empty.",
  },
  Company: {
    meaning:
      "Company name from the PE resources. The file author sets it, so it can be false or empty.",
  },
  CommandLine: {
    meaning:
      "Full command line of the process. Look for encoded commands, download cradles and unusual arguments.",
  },
  CurrentDirectory: {
    meaning: "Working directory of the process when it started.",
  },
  TerminalSessionId: {
    meaning:
      "ID of the Windows session of the process. Session 0 is for services.",
  },
  IntegrityLevel: {
    meaning:
      "Integrity level of the process: Low, Medium, High or System. High or System means elevated rights.",
  },
  LogonGuid: {
    meaning:
      "GUID that Sysmon makes for the logon session. It differs from the LogonGuid of event 4624. Use LogonId to join the Security log.",
  },
  LogonId: {
    meaning:
      "Hex ID of the logon session. It equals the TargetLogonId of the 4624 event that created the session.",
  },
  ParentProcessGuid: {
    meaning: "ProcessGuid of the parent process.",
  },
  ParentProcessId: {
    meaning: "Process ID of the parent process, in decimal.",
  },
  ParentImage: {
    meaning:
      "Full path of the parent process executable. An Office or browser parent for a shell is a common attack pattern.",
  },
  ParentCommandLine: {
    meaning: "Command line of the parent process.",
  },
  TargetFilename: {
    meaning:
      "Full path of the file that was created, overwritten, deleted or flagged. Check Startup folders, Temp and download folders.",
  },
  CreationUtcTime: {
    meaning: "Creation time of the file, in UTC.",
  },
  PreviousCreationUtcTime: {
    meaning:
      "Creation time of the file before the process changed it. A large gap from CreationUtcTime can mean timestomping.",
  },
  EventType: {
    meaning: "Kind of registry, pipe or WMI operation that Sysmon logged.",
    values: SYSMON_EVENT_TYPES,
  },
  TargetObject: {
    meaning:
      "Registry key or value path. Sysmon shortens root names (HKLM, HKU, HKCR). Keys of the current user appear under HKU\\SID.",
  },
  Details: {
    meaning:
      "Data that the process wrote to the registry value. Binary data shows as 'Binary Data'.",
  },
  NewName: {
    meaning: "New name of the registry key or value after a rename.",
  },
  ImageLoaded: {
    meaning:
      "Path of the module (event 7) or driver (event 6) that was loaded.",
  },
  Signed: {
    meaning: "true when the file has a signature.",
  },
  Signature: {
    meaning: "Name of the signer of the file.",
  },
  SignatureStatus: {
    meaning:
      "Result of the signature check. Valid means that the signature is correct. Other values need a check.",
  },
  SourceProcessGuid: {
    meaning: "ProcessGuid of the process that did the action.",
  },
  SourceProcessId: {
    meaning: "Process ID of the process that did the action, in decimal.",
  },
  SourceThreadId: {
    meaning: "ID of the thread that opened the target process.",
  },
  SourceImage: {
    meaning: "Path of the process that did the action.",
  },
  TargetProcessGuid: {
    meaning: "ProcessGuid of the process that was the target of the action.",
  },
  TargetProcessId: {
    meaning:
      "Process ID of the process that was the target of the action, in decimal.",
  },
  TargetImage: {
    meaning:
      "Path of the process that was the target of the action. lsass.exe as target can mean credential theft.",
  },
  NewThreadId: {
    meaning: "ID of the thread that was created in the target process.",
  },
  StartAddress: {
    meaning: "Memory address where the new thread starts.",
  },
  StartModule: {
    meaning:
      "Module that holds the start address. Sysmon infers it. It can be empty when the thread starts outside loaded modules, as injected code does.",
  },
  StartFunction: {
    meaning:
      "Function at the start address. Sysmon infers it. It can be empty.",
  },
  GrantedAccess: {
    meaning:
      "Access that the source process got on the target process, as a hex mask. Bits: 0x10 read memory, 0x20 write memory, 0x8 memory operations, 0x2 create thread, 0x400 query information, 0x1000 query limited information.",
    values: PROCESS_ACCESS_MASKS,
  },
  CallTrace: {
    meaning:
      "Stack of modules and offsets for the call that opened the process. UNKNOWN entries mean code in memory with no file on disk, such as injected code.",
  },
  Device: {
    meaning:
      "Disk or volume device that the process read directly, for example \\Device\\HarddiskVolume3.",
  },
  PipeName: {
    meaning:
      "Name of the named pipe. Some attack tools use known names, for example PSEXESVC for PsExec.",
  },
  Initiated: {
    meaning:
      "true when this computer started the connection (outbound). false when it received the connection.",
  },
  Protocol: {
    meaning: "Transport protocol of the connection: tcp or udp.",
  },
  SourceIsIpv6: {
    meaning: "true when the source address is IPv6.",
  },
  SourceIp: {
    meaning: "Source IP address of the connection.",
  },
  SourceHostname: {
    meaning: "Host name of the source address. It can be empty.",
  },
  SourcePort: {
    meaning: "Source port of the connection.",
  },
  SourcePortName: {
    meaning: "Service name of the source port. It can be empty.",
  },
  DestinationIsIpv6: {
    meaning: "true when the destination address is IPv6.",
  },
  DestinationIp: {
    meaning: "Destination IP address of the connection.",
  },
  DestinationHostname: {
    meaning:
      "Host name from a reverse DNS lookup of the destination. It can be empty or differ from the name that the process used.",
  },
  DestinationPort: {
    meaning: "Destination port of the connection.",
  },
  DestinationPortName: {
    meaning: "Service name of the destination port, for example https.",
  },
  QueryName: {
    meaning: "DNS name that the process looked up.",
  },
  QueryStatus: {
    meaning: "DNS result code. 0 means success.",
    values: DNS_QUERY_STATUS,
  },
  QueryResults: {
    meaning:
      "Answers to the DNS query. IPv4 addresses appear as ::ffff:a.b.c.d. 'type: 5' entries are CNAME names.",
  },
  Operation: {
    meaning: "Kind of change to the WMI item, for example created or deleted.",
  },
  EventNamespace: {
    meaning: "WMI namespace of the event filter.",
  },
  Name: {
    meaning: "Name of the WMI event filter or event consumer.",
  },
  Query: {
    meaning:
      "WQL query of the WMI event filter. It defines when the consumer runs.",
  },
  Type: {
    meaning: "Type of the WMI consumer, for example command line or script.",
  },
  Destination: {
    meaning:
      "What the WMI consumer runs, for example a command line or script. WMI persistence uses this.",
  },
  Consumer: {
    meaning: "WMI consumer in a binding.",
  },
  Filter: {
    meaning: "WMI filter in a binding.",
  },
  Archived: {
    meaning:
      "true when Sysmon saved a copy of the deleted file in its archive folder.",
  },
  IsExecutable: {
    meaning: "true when the file is an executable (PE) file.",
  },
  Configuration: {
    meaning: "Path of the Sysmon configuration file or the changed setting.",
  },
  ConfigurationFileHash: {
    meaning: "Hash of the Sysmon configuration file.",
  },
  State: {
    meaning: "State of the Sysmon service: Started or Stopped.",
  },
  Version: {
    meaning: "Version of Sysmon.",
  },
  SchemaVersion: {
    meaning: "Version of the Sysmon configuration schema.",
  },
};

const SYSTEM_FIELDS: Record<string, EventFieldInfo> = {
  ServiceName: {
    eventId: 7045,
    meaning: "Display name of the new service in 7045.",
  },
  ImagePath: {
    meaning:
      "Full command line of the service executable. Check for cmd.exe, PowerShell, random names and files in Temp or user folders.",
  },
  ServiceType: {
    meaning:
      "Type of the service, as text, for example user mode service or kernel mode driver.",
  },
  StartType: {
    meaning:
      "Start mode of the service, as text: auto start, demand start, disabled, boot start or system start.",
  },
  AccountName: {
    meaning:
      "Account that the service runs as. LocalSystem has full rights on the computer.",
  },
  param1: {
    meaning:
      "First value of the message. In 7031, 7034, 7035, 7036 and 7040, it is the service name. In 1074, it is the process that started the shutdown.",
  },
  param2: {
    meaning:
      "In 7036, the new state (running or stopped). In 7035, the control sent. In 7031 and 7034, the number of crashes. In 7040, the old start type. In 1074, the computer name.",
  },
  param3: {
    meaning:
      "In 7040, the new start type. In 7031, the wait time before the recovery action, in milliseconds. In 1074, the reason text.",
  },
  param4: {
    meaning:
      "In 7040, the short name of the service. In 7031, the recovery action. In 1074, the reason code.",
  },
  param5: {
    meaning: "In 1074, the shutdown type, for example restart or power off.",
  },
  param6: {
    meaning: "In 1074, the comment that the user typed.",
  },
  param7: {
    meaning: "In 1074, the user who started the shutdown.",
  },
  Channel: {
    meaning:
      "Name of the log that someone cleared (event 104). A clear of the Security or System log during an incident is a strong signal.",
  },
  BackupPath: {
    meaning: "Path of the backup of the log before the clear. Empty if none.",
  },
  TSId: {
    meaning: "Terminal Services session ID of the user.",
  },
  UserSid: {
    meaning: "SID of the user that the event is about.",
  },
};

const POWERSHELL_FIELDS: Record<string, EventFieldInfo> = {
  ContextInfo: {
    meaning:
      "Key and value lines about the pipeline. They include Host Application (the command line that started PowerShell), Command Name, Script Name, Runspace ID and User.",
  },
  UserData: {
    meaning: "Extra data from the pipeline. It is usually empty.",
  },
  Payload: {
    meaning:
      "Command invocation and parameter bindings with their values. It shows what the command did, also when the script was obfuscated.",
  },
  Path: {
    meaning:
      "Path of the script file. It is empty for interactive and encoded commands.",
  },
  MessageNumber: {
    meaning:
      "Position of this part of a split script block. Sort parts with the same ScriptBlockId by this number.",
  },
  MessageTotal: {
    meaning: "Total number of parts of the script block.",
  },
  ScriptBlockText: {
    meaning:
      "Text of the script block, after PowerShell decoded it. Search for IEX, FromBase64String, DownloadString and Net.WebClient.",
  },
  ScriptBlockId: {
    meaning:
      "GUID of the script block. Join all 4104 events with the same ID to rebuild a large script.",
  },
};

const TASK_SCHEDULER_FIELDS: Record<string, EventFieldInfo> = {
  UserContext: {
    meaning:
      "Account that the task uses. In 106, it is the account that registered the task.",
  },
  UserName: {
    meaning:
      "Account that changed the task. Events 140 and 141 show who updated or deleted it.",
  },
  InstanceId: {
    meaning:
      "GUID of one run of the task. Join the start, process and end events with it.",
  },
  TaskInstanceId: {
    meaning:
      "GUID of one run of the task. Join the start, action and end events with it.",
  },
  Path: {
    meaning: "Path of the program that the task started.",
  },
  ActionName: {
    meaning: "Command or action that the task started or finished.",
  },
  ResultCode: {
    meaning: "Return code of the action. 0 means success.",
  },
};

const DEFENDER_FIELDS: Record<string, EventFieldInfo> = {
  "Product Name": {
    meaning: "Name of the Microsoft antimalware product that wrote the event.",
  },
  "Product Version": {
    meaning: "Version of the antimalware product.",
  },
  Domain: {
    meaning: "Domain of the account that is tied to the event.",
  },
  SID: {
    meaning: "SID of the account that is tied to the event.",
  },
  "Scan ID": {
    meaning: "GUID of the scan. Events of one scan share it.",
  },
  "Scan Type": {
    meaning: "Type of the scan, for example Antimalware.",
  },
  "Scan Parameters Index": {
    meaning: "Code for the kind of scan.",
    values: DEFENDER_SCAN_PARAMETERS,
  },
  "Scan Parameters": {
    meaning: "Kind of scan: quick, full or custom.",
  },
  "Detection ID": {
    meaning:
      "GUID of the detection. Other events about the same detection can carry the same ID.",
  },
  "Detection Time": {
    meaning: "Time of the detection, in UTC.",
  },
  "Threat ID": {
    meaning: "Numeric ID of the threat in Defender signatures.",
  },
  "Threat Name": {
    meaning:
      "Defender name for the threat, for example Trojan:Win32/Name.A. Search this name in the Microsoft threat encyclopedia.",
  },
  "Severity Name": {
    meaning:
      "Severity of the threat, for example Low, Moderate, High or Severe.",
  },
  "Category Name": {
    meaning: "Category of the threat, for example Trojan or Backdoor.",
  },
  FWLink: {
    meaning: "Link to the Microsoft page for the threat.",
  },
  "Source Name": {
    meaning:
      "Part of Defender that found the threat, for example real-time protection or a scan.",
  },
  "Process Name": {
    meaning:
      "Process that was active when Defender found the threat. It can be Unknown.",
  },
  "Detection User": {
    meaning: "Account that was active at the detection, as DOMAIN\\user.",
  },
  Path: {
    meaning:
      "Where Defender found the threat. The prefix shows the type: file:_ for a file, containerfile:_ for an archive, webfile:_ for a download that includes the source URL.",
  },
  "Origin Name": {
    meaning:
      "Where the threat came from, for example local machine, network share or internet.",
  },
  "Execution Name": {
    meaning:
      "Whether the threat was running at the detection. It can be Unknown.",
  },
  "Type Name": {
    meaning: "How Defender identified the threat, for example Concrete.",
  },
  "Action Name": {
    meaning:
      "Action that Defender took or plans, for example Quarantine, Remove, Allow or No Action.",
  },
  "Error Code": {
    meaning: "Hex result code of the action. 0x0 means success.",
  },
  "Error Description": {
    meaning: "Text of the error code.",
  },
  "Remediation User": {
    meaning: "Account tied to the remediation action.",
  },
  "Signature Version": {
    meaning:
      "Version of the Defender signatures that made the detection. It shows how current they were.",
  },
  "Engine Version": {
    meaning: "Version of the Defender engine that made the detection.",
  },
  "Old Value": {
    meaning:
      "Setting before the change, as registry path = data. In 5007, watch Exclusions and DisableRealtimeMonitoring.",
  },
  "New Value": {
    meaning:
      "Setting after the change, as registry path = data. A new entry under Exclusions\\Paths, Extensions or Processes tells Defender to skip that item.",
  },
};

const FIREWALL_FIELDS: Record<string, EventFieldInfo> = {
  ModifyingUser: {
    meaning: "SID of the user who changed the firewall rule or setting.",
  },
  ModifyingApplication: {
    meaning:
      "Path of the program that changed the firewall, for example netsh.exe or powershell.exe.",
  },
  ApplicationPath: {
    meaning: "Program that the firewall rule applies to.",
  },
  Profiles: {
    meaning: "Network profiles that the rule applies to, as a bit mask.",
    values: FIREWALL_PROFILES,
  },
  LocalPorts: {
    meaning: "Local ports of the rule. * means any port.",
  },
  RemotePorts: {
    meaning: "Remote ports of the rule. * means any port.",
  },
  LocalAddresses: {
    meaning: "Local addresses of the rule. * means any address.",
  },
  RemoteAddresses: {
    meaning: "Remote addresses of the rule. * means any address.",
  },
};

const BITS_FIELDS: Record<string, EventFieldInfo> = {
  jobTitle: {
    meaning: "Name that the creator gave to the BITS job.",
  },
  jobId: {
    meaning: "GUID of the BITS job. Join the events of one job with it.",
  },
  jobOwner: {
    meaning: "Account that owns the BITS job.",
  },
  processPath: {
    meaning:
      "Program that created the job, for example bitsadmin.exe or powershell.exe.",
  },
  url: {
    meaning:
      "URL of the file that BITS transfers. It shows download and upload sources.",
  },
  name: {
    meaning: "Name of the BITS job.",
  },
  Id: {
    meaning: "GUID of the BITS job.",
  },
  transferId: {
    meaning: "GUID of this transfer.",
  },
  fileCount: {
    meaning: "Number of files in the job.",
  },
  fileLength: {
    meaning: "Size of the file, in bytes.",
  },
  bytesTotal: {
    meaning: "Total size of the transfer, in bytes.",
  },
  bytesTransferred: {
    meaning: "Bytes that BITS has transferred.",
  },
  hr: {
    meaning: "HRESULT of the operation. 0 means success.",
  },
};

const WINRM_FIELDS: Record<string, EventFieldInfo> = {
  connection: {
    meaning:
      "Target of the WinRM client connection, usually host and port. It shows the remote system.",
  },
  resourceUri: {
    meaning:
      "Resource that the client asked for. The PowerShell remoting endpoint is http://schemas.microsoft.com/powershell/Microsoft.PowerShell.",
  },
  username: {
    meaning: "User that authenticated to the WinRM service.",
  },
  authenticationMechanism: {
    meaning:
      "Authentication method of the WinRM logon, for example Kerberos, Negotiate, Basic or CredSSP.",
  },
};

const SESSION_MANAGER_FIELDS: Record<string, EventFieldInfo> = {
  User: {
    meaning: "User of the session, as DOMAIN\\user.",
  },
  SessionID: {
    meaning: "Terminal Services session ID. Join the session events with it.",
  },
  Address: {
    meaning:
      "Source address of the session. LOCAL means the console. For RDP, it is the client IP address.",
  },
  Reason: {
    meaning: "Code that explains why the session disconnected.",
    values: SESSION_DISCONNECT_REASONS,
  },
};

const RDP_CORE_FIELDS: Record<string, EventFieldInfo> = {
  ClientIP: {
    meaning:
      "IP address and port of the RDP client. Windows logs it when the server accepts the TCP connection, before authentication.",
  },
  IPString: {
    meaning:
      "IP address of the RDP client. Event 140 uses it for a failed logon with a wrong user name or password.",
  },
};

const OPENSSH_FIELDS: Record<string, EventFieldInfo> = {
  process: {
    meaning: "Name of the OpenSSH process that wrote the message.",
  },
  payload: {
    meaning:
      "Log message of the OpenSSH server. Logon messages hold the user, source address and port.",
  },
};

const CHANNEL_FIELDS: Record<string, Record<string, EventFieldInfo>> = {
  "bits-client": BITS_FIELDS,
  openssh: OPENSSH_FIELDS,
  "openssh-admin": OPENSSH_FIELDS,
  powershell: POWERSHELL_FIELDS,
  powershellcore: POWERSHELL_FIELDS,
  "remotedesktopservices-rdpcorets": RDP_CORE_FIELDS,
  sysmon: SYSMON_FIELDS,
  system: SYSTEM_FIELDS,
  taskscheduler: TASK_SCHEDULER_FIELDS,
  "terminalservices-localsessionmanager": SESSION_MANAGER_FIELDS,
  "windows-defender": DEFENDER_FIELDS,
  "windows-firewall-with-advanced-security-firewall": FIREWALL_FIELDS,
  winrm: WINRM_FIELDS,
};

interface FieldIndex {
  exact: Map<string, EventFieldInfo>;
  lowerCase: Map<string, EventFieldInfo>;
}

function indexFields(fields: Record<string, EventFieldInfo>): FieldIndex {
  const exact = new Map(Object.entries(fields));
  const lowerCase = new Map<string, EventFieldInfo>();
  for (const [name, info] of exact) {
    const key = name.toLowerCase();
    if (!lowerCase.has(key)) {
      lowerCase.set(key, info);
    }
  }
  return { exact, lowerCase };
}

const GENERIC_INDEX = indexFields(GENERIC_FIELDS);
const CHANNEL_INDEXES = new Map(
  Object.entries(CHANNEL_FIELDS).map(([slug, fields]) => [
    slug,
    indexFields(fields),
  ])
);

function lookup(index: FieldIndex, name: string): EventFieldInfo | undefined {
  return index.exact.get(name) ?? index.lowerCase.get(name.toLowerCase());
}

/** channelSlug is e.g. "security", "sysmon", "system", "powershell", "windows-powershell", "terminalservices-localsessionmanager". */
export function describeEventField(
  name: string,
  channelSlug: string,
  eventId?: number
): EventFieldInfo | undefined {
  const channelIndex = CHANNEL_INDEXES.get(channelSlug);
  const info =
    (channelIndex ? lookup(channelIndex, name) : undefined) ??
    lookup(GENERIC_INDEX, name);
  return info?.eventId === undefined || info.eventId === eventId
    ? info
    : undefined;
}
