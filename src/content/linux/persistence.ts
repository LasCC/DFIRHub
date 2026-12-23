import type { LinuxArtifact } from "./types";

export const persistence: LinuxArtifact[] = [
  {
    slug: "cron",
    name: "Cron and anacron",
    category: "Persistence",
    icon: "task-list",
    summary:
      "Find recurring jobs, their owners and the commands they schedule.",
    format: "Schedules and scripts",
    paths: [
      [
        "/etc/crontab",
        "System schedule with a user field between the time specification and command.",
      ],
      [
        "/etc/cron.d/",
        "Additional system schedules. Preserve the filename and permissions.",
      ],
      [
        "/var/spool/cron/crontabs/",
        "Debian and Ubuntu per-user crontabs. The filename identifies the account.",
      ],
      [
        "/var/spool/cron/",
        "Other distributions may keep per-user files directly in this directory.",
      ],
      [
        "/etc/anacrontab",
        "Periodic jobs described by a period, delay, job identifier and command.",
      ],
      [
        "/etc/cron.*/",
        "Inspect the hourly, daily, weekly and monthly script directories referenced by the schedules.",
      ],
    ],
    fields: [
      [
        "Schedule",
        "Resolve minute, hour, day and weekday in the relevant time zone, or identify a special schedule such as @reboot.",
      ],
      [
        "Owner",
        "System schedules include a user column. For a per-user crontab, check its owner.",
      ],
      [
        "Command and environment",
        "Resolve relative paths using the job’s environment. Compare the referenced script with captured process and file metadata.",
      ],
    ],
    limit:
      "Scheduled jobs can be skipped or delayed. Verify starts and outcomes in logs.",
    offline: [
      "Read a copied system crontab",
      "grep -Ev '^[[:space:]]*(#|$)' ./crontab",
      "Shows schedule and environment lines as text. Inspect any referenced scripts separately, without running them.",
    ],
    live: [
      "Read system schedules",
      "grep -Ev '^[[:space:]]*(#|$)' /etc/crontab\nls -la /etc/cron.d/",
      "Also check per-user schedules and anacron where installed. Some hosts rely entirely on systemd timers.",
    ],
    related: ["systemd-timers", "systemd-services", "linux-audit", "syslog"],
    sources: [
      {
        label: "Crontab format and special schedules",
        url: "https://manpages.debian.org/trixie/cron/crontab.5.en.html",
      },
      {
        label: "Debian cron file locations",
        url: "https://manpages.debian.org/trixie/cron/cron.8.en.html",
      },
      {
        label: "Anacron schedule format",
        url: "https://manpages.debian.org/trixie/anacron/anacrontab.5.en.html",
      },
      {
        label: "Dissect cron reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/os/unix/cronjobs.py",
      },
    ],
  },
  {
    slug: "systemd-services",
    name: "systemd services",
    category: "Persistence",
    icon: "services",
    summary:
      "Identify a service’s executable, account and configuration overrides.",
    format: "Unit files",
    paths: [
      [
        "/etc/systemd/system/",
        "Local system units, enablement links, masks and drop-in directories such as example.service.d/.",
      ],
      [
        "/usr/lib/systemd/system/",
        "Packaged unit definitions. /lib/systemd/system/ may point to the same directory.",
      ],
      [
        "/run/systemd/system/",
        "Volatile unit files and overrides. Also inspect /run/systemd/transient/ when available.",
      ],
      [
        "~/.config/systemd/user/",
        "Per-user units and drop-ins. Check the account’s XDG settings and the system-wide user directories.",
      ],
    ],
    fields: [
      [
        "ExecStart and User",
        "Check the executable, arguments, working directory and user. Include pre-start and post-start commands.",
      ],
      [
        "FragmentPath and DropInPaths",
        "Identify which unit and overrides systemd loaded. A higher-priority file or a mask can change the result.",
      ],
      [
        "ActiveState and UnitFileState",
        "Separate a current process from enablement. Correlate journal entries for the unit and boot with process evidence.",
      ],
    ],
    limit:
      "Loaded settings can differ from disk. Disabled services can still start on demand.",
    observation:
      "On Debian and Ubuntu, apt-daily.service was static and its timer was enabled.",
    offline: [
      "Inspect a copied unit file",
      "cat -- ./apt-daily.service",
      "Replace the example with the copied unit name. Read any overrides separately. This shows file contents only.",
    ],
    live: [
      "Check loaded service properties",
      "systemctl show apt-daily.service --no-pager -p FragmentPath -p DropInPaths -p ExecStart -p User -p UnitFileState -p ActiveState",
      "Replace apt-daily.service with the unit of interest. For the current user’s manager add --user.",
    ],
    related: ["systemd-timers", "systemd-journal", "sysv-init", "linux-audit"],
    sources: [
      {
        label: "Unit search order, drop-ins and masks",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html",
      },
      {
        label: "Service execution settings",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html",
      },
      {
        label: "systemctl unit properties",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemctl.html",
      },
      {
        label: "Autoruns for Linux unit resolution",
        url: "https://github.com/microsoft/Autoruns-for-Linux/blob/5e1afe3e9efca7f53ff655c6af6ab149f5e9acd0/src/scanners/systemd_effective.rs",
      },
    ],
  },
  {
    slug: "systemd-timers",
    name: "systemd timers",
    category: "Persistence",
    icon: "history",
    summary: "Identify the schedule and the unit a timer activates.",
    format: "Timer units",
    paths: [
      [
        "/etc/systemd/system/*.timer",
        "Local timer units. Check matching .timer.d/ overrides and timers.target.wants/ links.",
      ],
      [
        "/usr/lib/systemd/system/*.timer",
        "Vendor timers, sometimes available through /lib/systemd/system/ as well.",
      ],
      [
        "~/.config/systemd/user/*.timer",
        "Per-user timers. Check the relevant account and XDG settings.",
      ],
      [
        "/run/systemd/transient/",
        "Temporary timers may only be available in a live acquisition.",
      ],
    ],
    fields: [
      [
        "OnCalendar and OnBootSec",
        "Separate a wall-clock schedule from a delay relative to boot or activation.",
      ],
      [
        "Unit",
        "Follow the explicit target. By default a timer activates the service of the same base name.",
      ],
      [
        "Persistent and RandomizedDelaySec",
        "A missed calendar event may be caught up later. Random delays and timer accuracy can shift observed start times.",
      ],
    ],
    limit:
      "The target may already be active when the timer fires. Check the service journal.",
    observation:
      "Both lab timers allowed a random delay of up to 12 hours after the scheduled time.",
    offline: [
      "Inspect a copied timer",
      "cat -- ./apt-daily.timer",
      "Replace the sample name with the timer you collected. Read its paired service and any drop-ins separately.",
    ],
    live: [
      "List loaded timers and targets",
      "systemctl list-timers --all --no-pager",
      "Compare LAST, NEXT and ACTIVATES. Add --user for the current user’s timers. Look up earlier triggers in the journal.",
    ],
    related: ["systemd-services", "systemd-journal", "cron", "apt-dpkg"],
    sources: [
      {
        label: "systemd timer behavior",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html",
      },
      {
        label: "Unit directories and overrides",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.unit.html",
      },
      {
        label: "systemctl timer listing",
        url: "https://www.freedesktop.org/software/systemd/man/latest/systemctl.html",
      },
      {
        label: "Autoruns for Linux timer resolution",
        url: "https://github.com/microsoft/Autoruns-for-Linux/blob/5e1afe3e9efca7f53ff655c6af6ab149f5e9acd0/src/scanners/systemd_effective.rs#L438-L462",
      },
    ],
  },
  {
    slug: "sysv-init",
    name: "SysV init and rc.local",
    category: "Persistence",
    icon: "autoruns",
    summary: "Trace a boot link to its script and check whether it ran.",
    format: "Scripts and symlinks",
    paths: [
      ["/etc/init.d/", "Service scripts on Debian-based hosts."],
      ["/etc/rc*.d/", "Runlevel links. Preserve symlink targets."],
      ["/etc/rc.d/init.d/", "Alternative script location."],
      [
        "/etc/rc.local",
        "Check permissions and compatibility units. Some systems use /etc/rc.d/rc.local.",
      ],
    ],
    fields: [
      ["S and K links", "Read the runlevel, action and target together."],
      ["rc-local.service", "Look for a matching boot event and exit status."],
    ],
    limit: "Compatibility links can survive migration to systemd.",
    observation:
      "Both Debian and Ubuntu had an S01nginx link even though the lab VMs used a different init process.",
    offline: [
      "Review preserved links",
      "ls -la -- ./rc*.d/",
      "Use a copy that preserved symlinks. Check each target within the image.",
    ],
    live: [
      "Locate installed runlevel links",
      "find /etc/rc*.d/ -maxdepth 1 -type l -ls",
      "Check rc.local separately. Some hosts have no runlevel directories.",
    ],
    related: ["systemd-services", "systemd-journal", "cron"],
    sources: [
      {
        label: "Runlevel links",
        url: "https://manpages.debian.org/trixie/init-system-helpers/update-rc.d.8.en.html",
      },
      {
        label: "rc.local generator",
        url: "https://manpages.debian.org/trixie/systemd/systemd-rc-local-generator.8.en.html",
      },
    ],
  },
];
