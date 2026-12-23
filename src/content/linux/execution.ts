import type { LinuxArtifact } from "./types";

export const execution: LinuxArtifact[] = [
  {
    slug: "systemd-journal",
    observation:
      "In Debian 13 and Ubuntu 24.04 VMs running journald without a systemd manager, the test message appeared in /run/log/journal/ even though /var/log/journal/ existed. A copy of system.journal returned the same timestamp and message.",
    name: "systemd journal",
    category: "Logs and execution",
    icon: "logs",
    summary:
      "The journal connects messages from services, the kernel and user processes to a specific boot. Use it to place a login or service start on a timeline.",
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
      "Storage can be volatile, disabled or forwarded. Rotation and rate limits can remove messages. The same event may also appear in syslog.",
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
    related: [
      "ssh-logins",
      "systemd-services",
      "systemd-timers",
      "linux-audit",
    ],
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
    observation:
      "In Debian 13 and Ubuntu 24.04 tests, ausearch skipped a malformed synthetic SYSCALL record. With a complete event it returned the SYSCALL and EXECVE records together.",
    name: "Linux Audit",
    category: "Logs and execution",
    icon: "threat-hunting",
    summary:
      "Linux Audit can connect a login identity to a process, its arguments and the files it touched. Reconstruct the event from all records with the same timestamp and serial on one host.",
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
      "Rules determine coverage. Rotation and event loss can leave incomplete groups. Check the original log lines when a search returns no matches.",
    offline: [
      "Group recorded execution events",
      "ausearch -if ./audit.log -m EXECVE",
      "Use the auditd tools on a plain audit log. Keep the original numeric IDs for comparison with the host’s account files.",
    ],
    live: [
      "Review today’s execution events",
      "ausearch -ts today -m EXECVE",
      "Uses the host’s local day. Access to the audit logs usually requires additional privileges.",
    ],
    related: ["users-groups", "sudo", "shell-history", "systemd-journal"],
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
    slug: "shell-history",
    name: "Shell history",
    category: "Logs and execution",
    icon: "terminal",
    summary:
      "Bash, Zsh and fish histories can reveal commands entered in an interactive shell. Use them to find filenames and actions to check against process or file evidence.",
    format: "Shell history files",
    paths: [
      [
        "~/.bash_history",
        "Bash default. Check HISTFILE, including for root and service accounts.",
      ],
      [
        "~/.zsh_history",
        "A common Zsh HISTFILE setting. The actual history location depends on the shell configuration.",
      ],
      [
        "~/.local/share/fish/fish_history",
        "Default fish history under the user data directory. Check XDG_DATA_HOME and the selected history session.",
      ],
    ],
    fields: [
      [
        "Bash timestamps",
        "A comment character followed by epoch digits can mark the next history entry. Multiline commands may span several lines.",
      ],
      [
        "Zsh extended history",
        "When enabled, the prefix carries a start time and elapsed seconds. Plain entries may have neither.",
      ],
      [
        "fish cmd and when",
        "Compare the recorded command and timestamp. Use a reader that understands escaping and multiline values.",
      ],
    ],
    limit:
      "History can be filtered, edited, unwritten or shared across sessions. A command in history does not prove that it ran successfully. The file modification time cannot date every command.",
    offline: [
      "Inspect a copied Bash history",
      "tail -n 80 -- ./.bash_history",
      "Read as text. Do not execute or source collected history. Keep any timestamp markers with their entries.",
    ],
    live: [
      "Inspect the current Bash user’s saved history",
      'tail -n 80 -- "${HISTFILE:-$HOME/.bash_history}"',
      "This reads the saved file only. If HISTFILE is unset or empty, the default path may contain older sessions.",
    ],
    related: ["linux-audit", "sudo", "users-groups"],
    sources: [
      {
        label: "Bash history behavior",
        url: "https://manpages.debian.org/trixie/bash/bash.1.en.html#HISTORY",
      },
      {
        label: "Zsh history options",
        url: "https://zsh.sourceforge.io/Doc/Release/Options.html",
      },
      {
        label: "fish history command",
        url: "https://fishshell.com/docs/current/cmds/history.html",
      },
      {
        label: "Dissect command history formats",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/history.py",
      },
    ],
  },
];
