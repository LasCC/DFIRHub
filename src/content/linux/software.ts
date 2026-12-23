import type { LinuxArtifact } from "./types";

export const software: LinuxArtifact[] = [
  {
    slug: "apt-dpkg",
    name: "APT and dpkg transactions",
    category: "Software and provisioning",
    icon: "installed-software",
    summary:
      "Compare the requested package action with the state dpkg recorded.",
    format: "Text logs",
    paths: [
      [
        "/var/log/apt/history.log*",
        "Transaction blocks with requested actions.",
      ],
      ["/var/log/dpkg.log*", "Package actions and state changes."],
      ["/var/lib/dpkg/status", "Current package state on disk."],
    ],
    fields: [
      [
        "Commandline and Requested-By",
        "Identify the request and account when recorded.",
      ],
      [
        "Package, version and status",
        "Follow unpack, configuration and final status. Check for errors.",
      ],
    ],
    limit:
      "An install request may fail. Direct dpkg activity can bypass APT history.",
    offline: [
      "Compare two copied logs",
      "tail -n 25 ./history.log ./dpkg.log",
      "Use plain logs from the same time range. Check compressed rotations separately.",
    ],
    live: [
      "Check recent package changes",
      "tail -n 25 /var/log/apt/history.log /var/log/dpkg.log",
      "Confirm the system time zone before joining timestamps.",
    ],
    related: ["sudo", "linux-audit", "systemd-timers", "dnf-history"],
    sources: [
      {
        label: "Debian package logs",
        url: "https://www.debian.org/doc/manuals/debian-reference/ch02.en.html",
      },
      {
        label: "dpkg log records",
        url: "https://manpages.debian.org/trixie/dpkg/dpkg.1.en.html",
      },
      {
        label: "Ubuntu package management",
        url: "https://documentation.ubuntu.com/server/how-to/software/package-management/",
      },
    ],
  },
  {
    slug: "dnf-history",
    name: "DNF5 and YUM history",
    category: "Software and provisioning",
    icon: "installed-software",
    summary: "Date an RPM transaction and check whether it completed.",
    format: "SQLite or text",
    paths: [
      [
        "/usr/lib/sysimage/libdnf5/transaction_history.sqlite",
        "Default DNF5 database. Check transaction_history_dir.",
      ],
      ["/var/log/yum.log*", "Legacy YUM text logs where enabled."],
    ],
    fields: [
      [
        "Transaction ID",
        "Use the native history detail to identify package actions and results.",
      ],
      [
        "Begin and end",
        "Convert DNF5 epoch seconds to UTC. Verify the schema first.",
      ],
    ],
    limit:
      "DNF4, DNF5 and legacy YUM use different stores. Installed packages alone do not date a change.",
    observation:
      "Fedora 43 returned the same transaction ID and UTC start and end times in DNF5 and a SQLite snapshot.",
    offline: [
      "Read copied DNF5 transactions",
      "sqlite3 -readonly ./transaction_history.sqlite \"SELECT id, datetime(dt_begin,'unixepoch'), datetime(dt_end,'unixepoch') FROM trans ORDER BY id DESC LIMIT 20;\"",
      "Tested with Fedora 43. Keep SQLite sidecars. Use a text reader for yum.log.",
    ],
    live: [
      "Inspect the latest DNF5 transaction",
      "dnf5 history info last",
      "Use a transaction ID in place of last for an earlier change.",
    ],
    related: ["sudo", "linux-audit", "systemd-journal"],
    sources: [
      {
        label: "DNF5 history",
        url: "https://dnf5.readthedocs.io/en/latest/commands/history.8.html",
      },
      {
        label: "History directory",
        url: "https://dnf5.readthedocs.io/en/latest/dnf5.conf.5.html",
      },
      {
        label: "DNF5 database source",
        url: "https://github.com/rpm-software-management/dnf5/blob/326309fa503c205f0d1176e69100a0ceb1771622/libdnf5/transaction/db/db.cpp#L72-L83",
      },
      {
        label: "Legacy YUM logging",
        url: "https://docs.redhat.com/en-us/documentation/red_hat_enterprise_linux/7/pdf/system_administrators_guide/Red_Hat_Enterprise_Linux-7-System_Administrators_Guide-en-US.pdf#page=124",
      },
    ],
  },
  {
    slug: "docker",
    name: "Docker host records",
    category: "Software and provisioning",
    icon: "server",
    summary:
      "Match a container to its image, recorded state and logging driver.",
    format: "JSON and driver logs",
    paths: [
      [
        "/var/lib/docker/containers/<id>/config.v2.json",
        "Daemon metadata on a typical rootful installation.",
      ],
      [
        "/var/lib/docker/containers/<id>/<id>-json.log*",
        "Standard output and error when json-file is active.",
      ],
      [
        "/etc/docker/daemon.json",
        "Check data-root and logging defaults. Rootless paths can differ.",
      ],
    ],
    fields: [
      ["ID and Config.Image", "Use the full ID. Image tags can be reassigned."],
      [
        "State",
        "Compare StartedAt, FinishedAt and ExitCode with application logs.",
      ],
    ],
    limit:
      "Removed containers may be absent. A restart can replace earlier state. Metadata can contain secrets.",
    observation:
      "Four of five short test runs showed FinishedAt just before StartedAt. Check the logs before inferring duration.",
    offline: [
      "Read selected metadata",
      "jq '{ID,Name,image:.Config.Image,start:.State.StartedAt,end:.State.FinishedAt}' ./config.v2.json",
      "Use a working copy. Avoid printing the full environment.",
    ],
    live: [
      "List retained containers",
      "docker container ls -a --no-trunc --format '{{.ID}} {{.Image}} {{.Status}}'",
      "Confirm the Docker context points to the host under review. Requires authorized daemon access.",
    ],
    related: ["systemd-journal", "linux-audit", "cloud-init"],
    sources: [
      {
        label: "Docker container listing",
        url: "https://docs.docker.com/reference/cli/docker/container/ls/",
      },
      {
        label: "Inspect fields",
        url: "https://docs.docker.com/reference/cli/docker/inspect/",
      },
      {
        label: "Logging drivers",
        url: "https://docs.docker.com/engine/logging/configure/",
      },
      {
        label: "JSON file rotation",
        url: "https://docs.docker.com/engine/logging/drivers/json-file/",
      },
    ],
  },
  {
    slug: "cloud-init",
    name: "Cloud-init provisioning",
    category: "Software and provisioning",
    icon: "cloud-storage",
    summary:
      "Check whether first-boot provisioning created an account or service.",
    format: "Boot logs and state",
    paths: [
      ["/var/log/cloud-init.log*", "Stage, module and error messages."],
      ["/var/log/cloud-init-output.log*", "Output from provisioning commands."],
      [
        "/var/lib/cloud/instances/",
        "Per-instance state. Treat user data as sensitive.",
      ],
    ],
    fields: [
      [
        "Instance ID",
        "Match the instance directory to host and provider records.",
      ],
      [
        "Stage and result",
        "Check which module ran and whether it succeeded. Separate different boots.",
      ],
    ],
    limit:
      "Local provisioning logs alone cannot identify the cloud principal who requested a change.",
    offline: [
      "Find module and warning lines",
      "grep -Ei 'running module|warning|error' ./cloud-init.log | tail -n 30",
      "Start with a working copy. Review surrounding lines and avoid sharing secrets.",
    ],
    live: [
      "Check local initialization",
      "cloud-init status --long",
      "Check extended_status. Exit code 2 means provisioning finished with recoverable errors.",
    ],
    related: ["users-groups", "authorized-keys", "systemd-journal", "docker"],
    sources: [
      {
        label: "Log files and locations",
        url: "https://cloudinit.readthedocs.io/en/latest/reference/user_files.html",
      },
      {
        label: "cloud-init status",
        url: "https://cloudinit.readthedocs.io/en/latest/reference/cli.html",
      },
    ],
  },
];
