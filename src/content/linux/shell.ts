import type { LinuxArtifact } from "./types";

export const shell: LinuxArtifact[] = [
  {
    slug: "shell-history",
    name: "Shell history",
    category: "Shell activity",
    icon: "terminal",
    summary: "Look for commands recorded by Bash, Zsh or fish.",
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
      "History can be edited or incomplete. A line alone cannot confirm success or execution time.",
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
    related: ["linux-audit", "sudo", "shell-startup", "known-hosts"],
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
  {
    slug: "sudo",
    name: "sudo and su activity",
    category: "Shell activity",
    icon: "security",
    summary:
      "Check who requested a privilege change and which command was recorded.",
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
      "A request cannot prove success or reveal commands later typed inside a shell.",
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
    related: ["sudo-policy", "linux-audit", "shell-history", "ssh-logins"],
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
  {
    slug: "shell-startup",
    name: "Shell startup files",
    category: "Shell activity",
    icon: "terminal",
    summary: "Check what loads when an account starts a shell.",
    format: "Shell scripts",
    paths: [
      [
        "/etc/profile",
        "System login profile. Follow references to /etc/profile.d/.",
      ],
      [
        "~/.bash_profile",
        "Login Bash checks this before ~/.bash_login and ~/.profile.",
      ],
      ["~/.bashrc", "Interactive non-login Bash. A profile can load it too."],
      ["~/.zshrc", "Interactive Zsh. Check ZDOTDIR for a different directory."],
    ],
    fields: [
      [
        "Shell and mode",
        "Identify the executable and whether the shell was interactive or a login shell.",
      ],
      [
        "Sourced files",
        "Follow dot and source directives as text. Resolve paths in the user’s environment.",
      ],
    ],
    limit: "Files may be skipped by invocation options or conditional code.",
    offline: [
      "Read a copied profile",
      "sed -n '1,100p' ./profile",
      "Read as text. Never source the evidence.",
    ],
    live: [
      "List the current account’s startup files",
      "find \"$HOME\" -maxdepth 1 -type f \\( -name '.bash*' -o -name '.profile' -o -name '.zsh*' \\) -print",
      "Check symlinks and system-wide files separately.",
    ],
    related: ["shell-history", "users-groups", "linux-audit"],
    sources: [
      {
        label: "Bash invocation",
        url: "https://manpages.debian.org/trixie/bash/bash.1.en.html",
      },
      {
        label: "Zsh startup order",
        url: "https://zsh.sourceforge.io/Doc/Release/Files.html",
      },
    ],
  },
  {
    slug: "known-hosts",
    name: "SSH known hosts",
    category: "Shell activity",
    icon: "remote-access",
    summary:
      "Identify potential outbound SSH destinations and compare their host keys.",
    format: "OpenSSH host keys",
    paths: [
      ["~/.ssh/known_hosts*", "Separate active files from backups."],
      ["/etc/ssh/ssh_known_hosts", "Host keys shared by all users."],
      ["~/.ssh/config", "Check aliases and UserKnownHostsFile overrides."],
    ],
    fields: [
      [
        "Host and port",
        "Names may be hashed. A nonstandard port can appear as [host]:port.",
      ],
      [
        "Key fingerprint",
        "Compare against the server’s public host key and trusted inventory.",
      ],
    ],
    limit:
      "A preloaded key can exist without any connection. The file has no per-login timestamp.",
    offline: [
      "List stored fingerprints",
      "ssh-keygen -l -f ./known_hosts",
      "Use a copy. Markers such as @cert-authority change the meaning of an entry.",
    ],
    live: [
      "Check the current account’s file",
      'ssh-keygen -l -f "$HOME/.ssh/known_hosts"',
      "This reads the default file locally. Check client overrides.",
    ],
    related: ["shell-history", "ssh-logins", "ssh-policy"],
    sources: [
      {
        label: "Client host key files",
        url: "https://manpages.debian.org/trixie/openssh-client/ssh_config.5.en.html",
      },
      {
        label: "Known hosts format",
        url: "https://manpages.debian.org/trixie/openssh-server/sshd.8.en.html",
      },
      {
        label: "Fingerprint output",
        url: "https://manpages.debian.org/trixie/openssh-client/ssh-keygen.1.en.html",
      },
    ],
  },
];
