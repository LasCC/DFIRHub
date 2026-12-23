import type { LinuxArtifact } from "./types";

export const accounts: LinuxArtifact[] = [
  {
    slug: "users-groups",
    name: "Local users and groups",
    category: "Accounts and access",
    icon: "user-accounts",
    summary:
      "Map numeric IDs to local accounts, groups, home directories and shells.",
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
      "These files show current local state. Check older copies and directory services for historical access.",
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
    related: ["authorized-keys", "sudo-policy", "last-login", "shell-startup"],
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
    slug: "authorized-keys",
    name: "SSH authorized keys",
    category: "Accounts and access",
    icon: "credentials",
    summary: "Identify public keys that may grant access to an account.",
    format: "OpenSSH text",
    paths: [
      [
        "~/.ssh/authorized_keys",
        "Resolve home directories from the host’s account records.",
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
        "Check ownership and permissions. The SSH server can reject an otherwise valid key.",
      ],
    ],
    limit:
      "A listed key can be unused. Other keys may come from a directory service or certificate authority.",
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
    related: ["ssh-logins", "ssh-policy", "users-groups", "cloud-init"],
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
    slug: "ssh-policy",
    name: "SSH server policy",
    category: "Accounts and access",
    icon: "security",
    summary:
      "Check which authentication methods and key locations applied to a connection.",
    format: "OpenSSH configuration",
    paths: [
      [
        "/etc/ssh/sshd_config",
        "Start here and follow Include directives in order.",
      ],
      [
        "/etc/ssh/sshd_config.d/*.conf",
        "Common include directory. Check the main file first.",
      ],
    ],
    fields: [
      ["Match", "Resolve user, group and source conditions for the session."],
      [
        "AuthorizedKeysFile",
        "Expand paths for that account. Check external key providers too.",
      ],
      [
        "AuthenticationMethods",
        "Read alongside password and public key settings.",
      ],
    ],
    limit:
      "Current files can differ from the configuration used during a past login.",
    offline: [
      "Review the main file",
      "grep -Ev '^[[:space:]]*(#|$)' ./sshd_config",
      "Follow includes within the evidence copy. Avoid loading collected settings into the analyst’s SSH service.",
    ],
    live: [
      "Show current settings",
      "sshd -T | grep -E '^(authenticationmethods|authorizedkeysfile|passwordauthentication|pubkeyauthentication) '",
      "Use the installed daemon with sufficient privileges. Match blocks require connection details via -C.",
    ],
    related: ["ssh-logins", "authorized-keys", "users-groups"],
    sources: [
      {
        label: "Server directives and matching",
        url: "https://manpages.debian.org/trixie/openssh-server/sshd_config.5.en.html",
      },
      {
        label: "OpenSSH test mode",
        url: "https://manpages.debian.org/trixie/openssh-server/sshd.8.en.html",
      },
    ],
  },
  {
    slug: "sudo-policy",
    name: "Sudo policy",
    category: "Accounts and access",
    icon: "credentials",
    summary:
      "Check which commands a user or group could run as another account.",
    format: "sudoers text",
    paths: [
      ["/etc/sudoers", "Read defaults, aliases, rules and includes in order."],
      [
        "/etc/sudoers.d/",
        "Follow the configured include directory and its filename rules.",
      ],
    ],
    fields: [
      [
        "User, host and run-as",
        "Resolve groups and aliases as they existed at the time.",
      ],
      [
        "Commands and tags",
        "Check allowed arguments, exclusions and authentication requirements.",
      ],
    ],
    limit:
      "Permission alone cannot establish use. Directory services can supply other rules.",
    observation:
      "Debian 13 and Ubuntu 24.04 used @includedir. Fedora 43 used #includedir, which a blanket comment filter would hide.",
    offline: [
      "Read a copied policy",
      "grep -Ev '^[[:space:]]*($|#[[:space:]])' ./sudoers",
      "Keep #include, @include and numeric IDs. Follow included files separately.",
    ],
    live: [
      "Check installed policy files",
      "visudo -c",
      "Checks syntax and includes. A successful check alone says nothing about a specific user’s access.",
    ],
    related: ["sudo", "users-groups", "linux-audit"],
    sources: [
      {
        label: "sudoers rule evaluation",
        url: "https://manpages.debian.org/trixie/sudo/sudoers.5.en.html",
      },
      {
        label: "visudo check mode",
        url: "https://manpages.debian.org/trixie/sudo/visudo.8.en.html",
      },
    ],
  },
];
