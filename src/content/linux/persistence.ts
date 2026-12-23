import type { LinuxArtifact } from "./types";

export const persistence: LinuxArtifact[] = [
  {
    slug: "cron",
    name: "Cron and anacron",
    category: "Persistence",
    icon: "task-list",
    summary:
      "Scheduled jobs identify commands a host is configured to run and the account that should run them. Compare the schedule with cron messages, process records and script metadata.",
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
        "System schedules specify an account. Per-user crontabs omit that column. Check the owning user before interpreting the command.",
      ],
      [
        "Command and environment",
        "Resolve relative paths using the job’s environment. Compare the referenced script with captured process and file metadata.",
      ],
    ],
    limit:
      "A scheduled job may have been skipped or disabled. Anacron can run overdue jobs later. A recorded job start cannot establish success.",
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
    related: ["systemd-timers", "systemd-services", "linux-audit"],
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
    observation:
      "On Debian 13 and Ubuntu 24.04, apt-daily.service was static while apt-daily.timer was enabled. A service can be activated by its timer without having its own enablement link.",
    name: "systemd services",
    category: "Persistence",
    icon: "services",
    summary:
      "A service unit identifies a program systemd can launch, the account it should use and the conditions for starting it. Resolve overrides before comparing the command with journal activity.",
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
        "Resolve the effective executable, arguments, working directory and account. Check commands that run before or after the main process.",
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
      "Files on disk can have changed since the manager loaded them. A disabled service can still be started manually or by another unit.",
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
    related: ["systemd-timers", "systemd-journal", "cron", "linux-audit"],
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
    observation:
      "On Debian 13 and Ubuntu 24.04, apt-daily.timer included two daily calendar times and a randomized delay of up to 12 hours. The scheduled times alone could not establish when the service started.",
    name: "systemd timers",
    category: "Persistence",
    icon: "history",
    summary:
      "A timer tells systemd when to activate another unit. Resolve the target and compare the timer’s trigger with the service’s own events to establish what actually ran.",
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
      "A timer firing does not imply a new process started. For example, the target service may already have been active. Inspect its journal and result.",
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
    related: ["systemd-services", "systemd-journal", "cron"],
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
];
