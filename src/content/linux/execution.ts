import type { LinuxArtifact } from "./types";

export const execution: LinuxArtifact[] = [
  {
    slug: "systemd-journal",
    name: "systemd journal",
    category: "Logs and execution",
    icon: "logs",
    summary: "Match service, kernel and login events within a single boot.",
    format: "Binary journal",
    paths: [
      [
        "/var/log/journal/",
        "Persistent files in machine-specific directories. Include archived .journal files and incomplete .journal~ files.",
      ],
      [
        "/run/log/journal/",
        "Runtime files may disappear on shutdown. Check this location during live response.",
      ],
      [
        "/etc/systemd/journald.conf",
        "Read Storage and retention settings. Review journald.conf.d overrides as well.",
      ],
    ],
    fields: [
      [
        "_BOOT_ID and _MACHINE_ID",
        "Separate boots and hosts before correlating messages. A PID alone can refer to several processes over time.",
      ],
      [
        "_SYSTEMD_UNIT, _PID and _UID",
        "Identify the unit and process that sent a message. The sending process can be a logging service.",
      ],
      [
        "__REALTIME_TIMESTAMP",
        "Compare the wall clock with monotonic time within the same boot if the clock changed. Use UTC for a shared timeline.",
      ],
    ],
    limit:
      "Volatile logs disappear on reboot. Rate limits and rotation can leave gaps.",
    observation:
      "Debian 13 and Ubuntu 24.04 used /run/log/journal/ with journald running alone. The copy retained the test timestamp.",
    offline: [
      "Inspect copied journal files",
      "journalctl --directory=./journal --utc --no-pager -o verbose -n 20",
      "Place the journal files from one machine directly in ./journal. This shows the last 20 available entries with their fields.",
    ],
    live: [
      "Identify retained boots",
      "journalctl --list-boots --utc --no-pager",
      "Compare boot IDs with the incident window. Permissions limit which entries are visible.",
    ],
    related: ["syslog", "ssh-logins", "systemd-services", "linux-audit"],
    sources: [
      {
        label: "systemd journal fields",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.journal-fields.html",
      },
      {
        label: "Journal storage and retention",
        url: "https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html",
      },
      {
        label: "Reading journal files",
        url: "https://www.freedesktop.org/software/systemd/man/latest/journalctl.html",
      },
      {
        label: "Velociraptor journal reader",
        url: "https://github.com/Velocidex/velociraptor/blob/a75893e0d58304ea705af08baf7efd3911d58013/artifacts/definitions/Linux/Forensics/Journal.yaml",
      },
    ],
  },
  {
    slug: "linux-audit",
    name: "Linux Audit",
    category: "Logs and execution",
    icon: "threat-hunting",
    summary:
      "Join records from one audit event to identify the account, process and outcome.",
    format: "Audit log",
    paths: [
      [
        "/var/log/audit/audit.log*",
        "Usual destination, including rotated logs. Audit records for one event may be interleaved with others.",
      ],
      [
        "/etc/audit/auditd.conf",
        "Check log_file, write_logs and rotation settings.",
      ],
      [
        "/etc/audit/rules.d/*.rules",
        "Persistent rule fragments. Verify which rules were loaded during the incident.",
      ],
    ],
    fields: [
      [
        "msg=audit(time:serial)",
        "Group SYSCALL, EXECVE, CWD and PATH records by the full event identifier and host.",
      ],
      [
        "auid, uid and euid",
        "Compare the original login UID with real and effective UIDs. The login UID may be unset for system processes.",
      ],
      [
        "exe, success and exit",
        "Check the executable and syscall outcome. An exec that succeeds only establishes that the program started.",
      ],
    ],
    limit:
      "Rules control coverage. Check raw lines when a search returns no matches.",
    observation:
      "ausearch skipped a malformed test event on Debian and Ubuntu. A complete event returned both SYSCALL and EXECVE.",
    offline: [
      "Group recorded execution events",
      "ausearch -if ./audit.log -m EXECVE",
      "Use the auditd tools on a plain audit log. Keep the original numeric IDs for comparison with the host’s account files.",
    ],
    live: [
      "Review today’s execution events",
      "ausearch --input-logs -ts today -m EXECVE",
      "Reads the configured logs for the host’s local day. Check permissions if access fails.",
    ],
    related: ["users-groups", "sudo", "shell-history", "atop"],
    sources: [
      {
        label: "ausearch event matching and filters",
        url: "https://manpages.debian.org/trixie/auditd/ausearch.8.en.html",
      },
      {
        label: "Audit log configuration",
        url: "https://manpages.debian.org/trixie/auditd/auditd.conf.5.en.html",
      },
      {
        label: "Red Hat Linux Audit records",
        url: "https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/security_hardening/auditing-the-system_security-hardening",
      },
      {
        label: "Dissect audit log reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/log/audit.py",
      },
    ],
  },
  {
    slug: "syslog",
    name: "Syslog and kernel events",
    category: "Logs and execution",
    icon: "logs",
    summary:
      "Place device changes, crashes and service messages on the host timeline.",
    format: "Text or journal",
    paths: [
      [
        "/var/log/syslog*",
        "Common Debian and Ubuntu destination with rsyslog.",
      ],
      ["/var/log/messages*", "Common on RPM-based hosts."],
      ["/var/log/kern.log*", "Separate kernel stream when configured."],
      ["/etc/rsyslog.d/", "Check routing, filters and remote forwarding."],
    ],
    fields: [
      [
        "Timestamp and host",
        "Older syslog stamps omit year and offset. Check the original sender.",
      ],
      [
        "Program and PID",
        "Compare the message with the same boot in journald.",
      ],
    ],
    limit:
      "Forwarded records can duplicate local events. A kernel message can exist only in the journal.",
    offline: [
      "Inspect a copied log",
      "tail -n 50 -- ./syslog",
      "Substitute an uncompressed messages or kern.log file if applicable.",
    ],
    live: [
      "Read this boot’s kernel messages",
      "journalctl -k -b --utc --no-pager -n 50",
      "Requires a readable journal. This view excludes user services.",
    ],
    related: ["systemd-journal", "linux-audit", "ufw"],
    sources: [
      {
        label: "rsyslog routing",
        url: "https://manpages.debian.org/trixie/rsyslog/rsyslog.conf.5.en.html",
      },
      {
        label: "Traditional syslog time",
        url: "https://www.rfc-editor.org/rfc/rfc3164",
      },
      {
        label: "Kernel journal filters",
        url: "https://manpages.debian.org/trixie/systemd/journalctl.1.en.html",
      },
    ],
  },
  {
    slug: "atop",
    name: "Process samples",
    category: "Logs and execution",
    icon: "program-execution",
    summary: "Recover processes and resource use recorded before collection.",
    format: "atop raw log",
    paths: [
      ["/var/log/atop/atop_*", "Daily raw files when the recorder is enabled."],
      [
        "/etc/default/atop",
        "Check the interval and retention settings where present.",
      ],
    ],
    fields: [
      [
        "PRG",
        "Match command, PID, parent, account and start time within each sample.",
      ],
      [
        "CPU and memory",
        "Compare intervals before treating a spike as sustained activity.",
      ],
    ],
    limit:
      "Short processes can fall between samples. Command lines may be truncated or sensitive.",
    observation:
      "Debian 13 and Ubuntu 24.04 both replayed two local samples with the native atop reader.",
    offline: [
      "Read process records",
      "atop -r ./atop.raw -P PRG | head -n 30",
      "Use a compatible atop version on the working copy.",
    ],
    live: [
      "Check recording files",
      "ls -lh /var/log/atop/",
      "Check which dates are present before reading the raw logs.",
    ],
    related: ["linux-audit", "systemd-journal", "shell-history"],
    sources: [
      {
        label: "atop recording and replay",
        url: "https://manpages.debian.org/trixie/atop/atop.1.en.html",
      },
      {
        label: "Dissect atop reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/log/atop.py#L254-L291",
      },
    ],
  },
];
