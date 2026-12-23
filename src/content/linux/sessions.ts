import type { LinuxArtifact } from "./types";

export const sessions: LinuxArtifact[] = [
  {
    slug: "ssh-logins",
    name: "SSH authentication",
    category: "Logins and sessions",
    icon: "remote-access",
    summary:
      "Check the account, method and peer address for an SSH login attempt.",
    format: "Syslog or journal",
    paths: [
      [
        "/var/log/auth.log*",
        "Common on Debian and Ubuntu with auth logging enabled. Check rotated copies.",
      ],
      ["/var/log/secure*", "Common on RHEL and related systems with rsyslog."],
      [
        "/var/log/journal/",
        "Persistent systemd journal. Also check /run/log/journal/ on a live host.",
      ],
    ],
    fields: [
      [
        "Accepted / Failed",
        "Separate completed authentication from rejected attempts. Look for an adjacent PAM session-open message.",
      ],
      [
        "sshd / sshd-session",
        "Check both program names. OpenSSH 9.8 moved some messages to a per-session process.",
      ],
      [
        "User, address and port",
        "Match peer, account and PID within one boot. Compare any logged key fingerprint with authorized keys.",
      ],
    ],
    limit:
      "An accepted key can lead to file transfer without a shell. Proxies can hide the original address.",
    observation:
      "On Debian 13 and Ubuntu 24.04, the query matched both sshd and sshd-session in a synthetic log.",
    offline: [
      "Search a copied auth log",
      "grep -E 'sshd(-session)?\\[' ./auth.log",
      "Use the uncompressed auth.log or secure file. Older syslog timestamps may omit the year and time zone.",
    ],
    live: [
      "Read SSH journal entries",
      "journalctl --no-pager --utc -t sshd -t sshd-session",
      "Visibility depends on the journal permissions and retention policy.",
    ],
    related: ["authorized-keys", "ssh-policy", "login-records", "wtmpdb"],
    sources: [
      {
        label: "OpenSSH 9.8 logging changes",
        url: "https://www.openssh.org/txt/release-9.8",
      },
      {
        label: "OpenSSH server and authentication",
        url: "https://man.openbsd.org/sshd.8",
      },
      {
        label: "Journal filters and timestamps",
        url: "https://www.freedesktop.org/software/systemd/man/latest/journalctl.html",
      },
      {
        label: "Plaso support for both SSH program names",
        url: "https://github.com/log2timeline/plaso/blob/ee5a0ab4f7af07f61b0554ba8edc0700514efc5a/plaso/parsers/text_plugins/syslog.py#L403-L405",
      },
    ],
  },
  {
    slug: "login-records",
    name: "utmp, wtmp and btmp",
    category: "Logins and sessions",
    icon: "timeline",
    summary: "Compare active sessions, past logins and failed attempts.",
    format: "Binary utmp records",
    paths: [
      [
        "/var/log/wtmp*",
        "Historical session and system records, including rotated files. Identify SQLite files before parsing.",
      ],
      [
        "/var/log/btmp*",
        "Failed login attempts where the login service records them.",
      ],
      [
        "/run/utmp",
        "Current session state, often also available as /var/run/utmp. Volatile across boots.",
      ],
    ],
    fields: [
      [
        "ut_type",
        "USER_PROCESS indicates a user session. DEAD_PROCESS can mark its end. Check BOOT_TIME before pairing events.",
      ],
      [
        "ut_user and ut_line",
        "Compare the login name and terminal with authentication messages. Terminals and PIDs can be reused.",
      ],
      [
        "ut_host and ut_tv",
        "Inspect the recorded host and timestamp. Preserve the source time zone when comparing rendered output.",
      ],
    ],
    limit:
      "Recording varies by service and platform. Check for wtmpdb if wtmp is empty.",
    observation:
      "Ubuntu 24.04 accepted a classic wtmp file. Debian 13 routed last to wtmpdb after installation.",
    offline: [
      "Read a classic wtmp copy",
      "last -F -w -f ./wtmp",
      "Use util-linux last on a compatible system such as Ubuntu 24.04. A wtmpdb implementation of last expects SQLite instead.",
    ],
    live: [
      "Show recorded current sessions",
      "who -u",
      "Reads current session accounting. Compare with SSH or PAM events to find sessions missing from utmp.",
    ],
    related: ["wtmpdb", "last-login", "ssh-logins", "systemd-journal"],
    sources: [
      {
        label: "Linux utmp record layout",
        url: "https://manpages.debian.org/trixie/manpages/utmp.5.en.html",
      },
      {
        label: "Ubuntu util-linux last and lastb",
        url: "https://manpages.ubuntu.com/manpages/noble/en/man1/last.1.html",
      },
      {
        label: "Dissect session record reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/log/utmp.py",
      },
    ],
  },
  {
    slug: "wtmpdb",
    name: "wtmpdb sessions",
    category: "Logins and sessions",
    icon: "storage",
    summary:
      "Read login, logout and boot times from a wtmpdb session database.",
    format: "SQLite",
    paths: [
      [
        "/var/lib/wtmpdb/wtmp.db",
        "Upstream location. On Debian 13 this can point to the file in /var/log.",
      ],
      [
        "/var/log/wtmp.db",
        "Debian PAM default. Check whether both paths resolve to the same file before counting sessions.",
      ],
    ],
    fields: [
      [
        "Type and User",
        "Separate user sessions from system events such as a boot. A repeated username can have concurrent sessions.",
      ],
      [
        "Login and Logout",
        "Stored as microseconds since the Unix epoch. An absent logout can also reflect an interrupted or incomplete record.",
      ],
      [
        "TTY and RemoteHost",
        "Correlate the terminal and remote host with the SSH event on the same host. Check the Service field when present.",
      ],
    ],
    limit:
      "Coverage depends on PAM configuration. Lastlog2 stores only the latest login per user.",
    observation:
      "On Debian 13 both listed paths pointed to the same database. Count it once.",
    offline: [
      "Read a working copy",
      "wtmpdb last -F -f ./wtmp.db",
      "Use the wtmpdb package and a consistent copy of the database. Preserve any SQLite sidecars with the original.",
    ],
    live: [
      "Read the configured database",
      "wtmpdb last -F",
      "Check the PAM configuration for a custom database file. The command displays times using the reader’s time zone.",
    ],
    related: ["login-records", "last-login", "ssh-logins", "users-groups"],
    sources: [
      {
        label: "wtmpdb project and schema",
        url: "https://github.com/thkukuk/wtmpdb",
      },
      {
        label: "Debian PAM storage paths",
        url: "https://manpages.debian.org/trixie/libpam-wtmpdb/pam_wtmpdb.8.en.html#FILES",
      },
      {
        label: "wtmpdb commands and options",
        url: "https://manpages.debian.org/trixie/wtmpdb/wtmpdb.8.en.html",
      },
      {
        label: "Velociraptor session reader",
        url: "https://github.com/Velocidex/velociraptor/blob/a75893e0d58304ea705af08baf7efd3911d58013/artifacts/definitions/Linux/Sys/LastUserLogin.yaml",
      },
    ],
  },
  {
    slug: "last-login",
    name: "Last login per user",
    category: "Logins and sessions",
    icon: "user-activity",
    summary: "Find an account’s last recorded login, terminal and source host.",
    format: "lastlog or SQLite",
    paths: [
      [
        "/var/lib/lastlog/lastlog2.db",
        "SQLite database on hosts using lastlog2.",
      ],
      ["/var/log/lastlog", "Classic sparse file indexed by numeric UID."],
    ],
    fields: [
      [
        "Name or UID",
        "Resolve the account against the host’s own user records.",
      ],
      [
        "Time, TTY and RemoteHost",
        "Compare with SSH and session logs at that time.",
      ],
    ],
    limit:
      "One record per user. Missing entries can reflect PAM configuration.",
    observation:
      "On ARM64, a 296-byte classic sample imported successfully. A 292-byte layout returned no entry.",
    offline: [
      "Read a lastlog2 copy",
      "lastlog2 -d ./lastlog2.db",
      "Use the lastlog2 reader only for SQLite. Keep any sidecar files.",
    ],
    live: [
      "List recorded logins",
      "lastlog2 -a",
      "Requires a populated database. Use lastlog for the classic file.",
    ],
    related: ["login-records", "wtmpdb", "ssh-logins", "users-groups"],
    sources: [
      {
        label: "lastlog2 reader and formats",
        url: "https://manpages.debian.org/trixie/lastlog2/lastlog2.8.en.html",
      },
      {
        label: "Classic lastlog",
        url: "https://manpages.ubuntu.com/manpages/noble/en/man8/lastlog.8.html",
      },
    ],
  },
];
