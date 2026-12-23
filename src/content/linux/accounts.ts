import type { LinuxArtifact } from "./types";

export const accounts: LinuxArtifact[] = [
  {
    slug: "authorized-keys",
    name: "SSH authorized keys",
    category: "Accounts and access",
    icon: "credentials",
    summary:
      "An authorized key identifies a public key that may grant access to an account. Match its fingerprint with a successful SSH log entry to investigate whether it was used.",
    format: "OpenSSH text",
    paths: [
      [
        "~/.ssh/authorized_keys",
        "Resolve each home directory from the host’s account records. Include root and accounts outside /home.",
      ],
      [
        "/root/.ssh/authorized_keys",
        "Check root separately. Server policy may prohibit root logins.",
      ],
      [
        "/etc/ssh/sshd_config",
        "Check AuthorizedKeysFile, AuthorizedKeysCommand, Match blocks and any Include directives.",
      ],
      [
        "/etc/ssh/sshd_config.d/*.conf",
        "Common configuration fragments when included by the main file.",
      ],
    ],
    fields: [
      [
        "Key fingerprint",
        "Compare the SHA256 fingerprint with the one logged by the server, when available. The trailing comment can be edited.",
      ],
      [
        "Options",
        "Check source restrictions, forced commands and forwarding limits before describing what access was possible.",
      ],
      [
        "Account and permissions",
        "Identify the owning account and the effective server policy. Ownership or mode checks may prevent an otherwise valid key from working.",
      ],
    ],
    limit:
      "A provisioned key can be unused. A missing file does not exclude keys supplied by a central service or certificate authority. Only public key files are needed for this check.",
    offline: [
      "Fingerprint a copied public key list",
      "ssh-keygen -l -E sha256 -f ./authorized_keys",
      "Compare fingerprints rather than copying the full key into your case notes. Inspect the original options separately.",
    ],
    live: [
      "Check the current account’s key list",
      'ssh-keygen -l -E sha256 -f "$HOME/.ssh/authorized_keys"',
      "This checks the current user’s default path. Review sshd configuration before applying the result to another account.",
    ],
    related: ["ssh-logins", "users-groups", "sudo"],
    sources: [
      {
        label: "OpenSSH authorization and includes",
        url: "https://manpages.debian.org/trixie/openssh-server/sshd_config.5.en.html",
      },
      {
        label: "Authorized keys format",
        url: "https://man.openbsd.org/sshd.8",
      },
      {
        label: "ssh-keygen fingerprint options",
        url: "https://man.openbsd.org/ssh-keygen.1",
      },
      {
        label: "Dissect OpenSSH key reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/apps/ssh/openssh.py",
      },
    ],
  },
  {
    slug: "users-groups",
    name: "Local users and groups",
    category: "Accounts and access",
    icon: "user-accounts",
    summary:
      "Resolve numeric file owners, audit identities and group memberships using the host’s own account files. The home directory also tells you where to look for SSH keys and shell history.",
    format: "Colon-delimited text",
    paths: [
      [
        "/etc/passwd",
        "One local account per line, including UID, primary GID, home and login shell.",
      ],
      [
        "/etc/group",
        "Group names and numeric GIDs with explicit member lists. Primary members may be absent from the list.",
      ],
    ],
    fields: [
      [
        "UID",
        "Compare the numeric owner in a file or audit event with the UID in the third field. Check for reused or shared values.",
      ],
      [
        "Primary GID",
        "Match the fourth passwd field to the third group field. Read supplementary memberships separately.",
      ],
      [
        "Home and shell",
        "Use fields six and seven for the account’s home and login shell. A configured shell does not establish a login.",
      ],
    ],
    limit:
      "These are current local records. Network identities can come from other name services. Reconstruct historical membership using older copies and account-change logs.",
    offline: [
      "Read local identity records",
      "cut -d: -f1,3,4,6,7 ./passwd\ncut -d: -f1,3,4 ./group",
      "Run beside copies of both files. The output omits the password field and preserves the original numeric IDs.",
    ],
    live: [
      "List local accounts and memberships",
      "cut -d: -f1,3,4,6,7 /etc/passwd\ncut -d: -f1,3,4 /etc/group",
      "Reads only the local files, so it avoids querying external name services.",
    ],
    related: ["authorized-keys", "sudo", "linux-audit", "shell-history"],
    sources: [
      {
        label: "Linux account file format",
        url: "https://man7.org/linux/man-pages/man5/passwd.5.html",
      },
      {
        label: "Linux group file format",
        url: "https://man7.org/linux/man-pages/man5/group.5.html",
      },
      {
        label: "Velociraptor local account reader",
        url: "https://github.com/Velocidex/velociraptor/blob/a75893e0d58304ea705af08baf7efd3911d58013/artifacts/definitions/Linux/Sys/Users.yaml",
      },
    ],
  },
  {
    slug: "sudo",
    name: "sudo and su activity",
    category: "Accounts and access",
    icon: "security",
    summary:
      "A sudo event can identify the invoking user, the requested command and the target account. A su session can show a switch between identities, with less detail about subsequent activity.",
    format: "Syslog or journal",
    paths: [
      [
        "/var/log/auth.log*",
        "Check sudo, su and PAM messages, including rotated logs.",
      ],
      [
        "/var/log/secure*",
        "Common RHEL-family destination for authentication and privilege messages.",
      ],
      [
        "/var/log/journal/",
        "Check unit and program identifiers. Also consider the runtime journal in /run/log/journal/.",
      ],
      [
        "/var/log/sudo-io/",
        "Possible session recordings if sudo I/O logging was configured. Handle as sensitive evidence.",
      ],
    ],
    fields: [
      [
        "TTY and PWD",
        "Connect the requesting terminal and working directory to the surrounding session.",
      ],
      [
        "USER and COMMAND",
        "Distinguish the requested target account from the invoker. Check the message for a rejection or authentication failure.",
      ],
      [
        "PAM session",
        "Match session opening and closing messages with Audit records for the same login UID and time.",
      ],
    ],
    limit:
      "A logged request alone cannot establish exit status. A command that starts a shell does not list the commands later typed inside it.",
    offline: [
      "Find account switches in a log copy",
      "grep -E '(sudo|su)(\\[[0-9]+\\])?:' ./auth.log",
      "Use a plain auth.log or secure file. Review adjacent PAM messages and any continued lines.",
    ],
    live: [
      "Read journal messages from sudo and su",
      "journalctl --no-pager --utc -t sudo -t su",
      "Checks these two identifiers. An alternative syslog tag or remote sudo log server can hold additional records.",
    ],
    related: ["linux-audit", "users-groups", "shell-history", "ssh-logins"],
    sources: [
      {
        label: "sudoers event and I/O logging",
        url: "https://manpages.debian.org/trixie/sudo/sudoers.5.en.html",
      },
      {
        label: "su sessions and PAM",
        url: "https://manpages.debian.org/trixie/util-linux/su.1.en.html",
      },
      {
        label: "Dissect authentication log reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/log/auth.py",
      },
    ],
  },
];
