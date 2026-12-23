export interface SigmaExample {
  title: string;
  description: string;
  yaml: string;
}

export const sigmaExamples: SigmaExample[] = [
  {
    title: "Suspicious PowerShell Encoded Command",
    description:
      "Detects encoded PowerShell execution commonly used by attackers",
    yaml: `title: Suspicious PowerShell Encoded Command
id: 3afa0b74-8cec-4eae-ad76-611611acd6e6
status: experimental
description: Detects execution of PowerShell with encoded commands
author: DFIRHub
date: 2026-10-18
logsource:
    category: process_creation
    product: windows
detection:
    selection:
        Image|endswith: '\\powershell.exe'
        CommandLine|contains:
            - '-enc '
            - '-EncodedCommand '
            - '-e '
    condition: selection
level: high
tags:
    - attack.execution
    - attack.t1059.001`,
  },
  {
    title: "LSASS Memory Dump via Procdump",
    description: "Detects LSASS credential dumping using Sysinternals Procdump",
    yaml: `title: LSASS Memory Dump via Procdump
id: 3b670393-1a18-412a-9de8-eb3885b15403
status: experimental
description: Detects usage of procdump to dump LSASS memory for credential theft
author: DFIRHub
date: 2026-10-18
logsource:
    category: process_creation
    product: windows
detection:
    selection:
        CommandLine|contains|all:
            - 'procdump'
            - 'lsass'
    condition: selection
level: critical
tags:
    - attack.credential_access
    - attack.t1003.001`,
  },
  {
    title: "Suspicious Scheduled Task Creation",
    description: "Detects creation of scheduled tasks via command line",
    yaml: `title: Suspicious Scheduled Task Creation
id: 8a1d5b07-f038-4513-92f1-97366326df4f
status: experimental
description: Detects creation of scheduled tasks which is a common persistence technique
author: DFIRHub
date: 2026-10-18
logsource:
    category: process_creation
    product: windows
detection:
    selection:
        Image|endswith: '\\schtasks.exe'
        CommandLine|contains: '/create'
    condition: selection
level: medium
tags:
    - attack.persistence
    - attack.t1053.005`,
  },
  {
    title: "Registry Run Key Modification",
    description: "Detects modifications to registry Run keys for persistence",
    yaml: `title: Registry Run Key Modification
id: fedfd221-1a9c-4b58-988b-5fd76fe95966
status: experimental
description: Detects modification of Run and RunOnce registry keys
author: DFIRHub
date: 2026-10-18
logsource:
    category: registry_event
    product: windows
detection:
    selection:
        TargetObject|contains:
            - '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\\'
            - '\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\RunOnce\\'
    condition: selection
level: medium
tags:
    - attack.persistence
    - attack.t1547.001`,
  },
  {
    title: "Certutil Download Cradle",
    description: "Detects use of certutil to download files from the internet",
    yaml: `title: Certutil Download Cradle
id: ec990cb6-b168-46cf-a82c-271e5cf6bebd
status: experimental
description: Detects certutil.exe being used to download remote files
author: DFIRHub
date: 2026-10-18
logsource:
    category: process_creation
    product: windows
detection:
    selection:
        Image|endswith: '\\certutil.exe'
        CommandLine|contains:
            - 'urlcache'
            - 'verifyctl'
    condition: selection
level: high
tags:
    - attack.command_and_control
    - attack.t1105`,
  },
  {
    title: "Brute Force: Many Failed Logons (Correlation)",
    description: "A correlation rule with the rule it counts, separated by ---",
    yaml: `title: Failed Logon
name: failed_logon
id: 70ee4b71-7c54-4443-8c70-880af1547753
status: experimental
description: A logon attempt failed
author: DFIRHub
date: 2026-12-10
logsource:
    product: windows
    service: security
detection:
    selection:
        EventID: 4625
    condition: selection
level: low
---
title: Many Failed Logons From One Source
id: 6a1ad8ca-d0dd-4b99-8ec1-cf60e8331d36
status: experimental
description: Ten or more failed logons from the same source address in five minutes
author: DFIRHub
date: 2026-12-10
correlation:
    type: event_count
    rules:
        - failed_logon
    group-by:
        - IpAddress
    timespan: 5m
    condition:
        gte: 10
level: high
tags:
    - attack.credential_access
    - attack.t1110`,
  },
];
