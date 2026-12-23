import type { LinuxArtifact } from "./types";

export const network: LinuxArtifact[] = [
  {
    slug: "web-requests",
    name: "Apache and Nginx requests",
    category: "Network services",
    icon: "server",
    summary: "Trace a request by time, target, client and response status.",
    format: "HTTP access logs",
    paths: [
      [
        "/var/log/nginx/access.log*",
        "Check access_log and log_format for the virtual host.",
      ],
      ["/var/log/apache2/access.log*", "Check CustomLog and LogFormat."],
      [
        "/var/log/httpd/access_log*",
        "Common Apache location on RPM-based hosts.",
      ],
    ],
    fields: [
      [
        "Request line",
        "Match method, path and protocol to the application log.",
      ],
      [
        "Client and status",
        "Check the time offset, proxy chain, status and byte count.",
      ],
    ],
    limit:
      "An HTTP success code alone does not establish that an application action succeeded.",
    observation:
      "Apache logged a 404 for a missing file. Nginx logged a 200 for a lab request forwarded by HAProxy.",
    offline: [
      "Read recent requests",
      "tail -n 30 -- ./access.log",
      "Start with an uncompressed log. Confirm the format before assigning columns.",
    ],
    live: [
      "Locate local access logs",
      "find /var/log -maxdepth 3 -type f \\( -name '*access.log*' -o -name '*access_log*' \\) -print",
      "Also check virtual host settings and remote log destinations.",
    ],
    related: ["haproxy", "ufw", "syslog"],
    sources: [
      {
        label: "Apache logging",
        url: "https://httpd.apache.org/docs/2.4/logs.html",
      },
      {
        label: "Nginx logging module",
        url: "https://nginx.org/en/docs/http/ngx_http_log_module.html",
      },
    ],
  },
  {
    slug: "ufw",
    name: "UFW firewall logs",
    category: "Network services",
    icon: "security",
    summary:
      "Check how the firewall handled a packet and which interface saw it.",
    format: "Kernel messages",
    paths: [
      [
        "/var/log/ufw.log*",
        "Dedicated file when the logging rules route messages here.",
      ],
      ["/var/log/kern.log*", "Check for duplicate kernel messages."],
      [
        "/etc/rsyslog.d/20-ufw.conf",
        "Packaged routing rules on Debian and Ubuntu.",
      ],
    ],
    fields: [
      ["Prefix", "Check the recorded action, such as UFW BLOCK."],
      [
        "IN, OUT and PROTO",
        "Read interface and protocol before interpreting SRC, DST, SPT and DPT.",
      ],
    ],
    limit:
      "A logged packet cannot confirm a completed connection. Logging levels and rate limits affect coverage.",
    observation:
      "One synthetic UFW line reached both syslog and a dedicated file in our rsyslog test.",
    offline: [
      "Find UFW records",
      "grep -F '[UFW ' ./ufw.log | tail -n 30",
      "Use the kernel log or syslog copy if there is no dedicated file.",
    ],
    live: [
      "Check the dedicated UFW log",
      "grep -F '[UFW ' /var/log/ufw.log | tail -n 30",
      "If the file is absent, check the kernel journal and rsyslog routing.",
    ],
    related: ["syslog", "systemd-journal", "web-requests", "remote-support"],
    sources: [
      {
        label: "UFW logging levels",
        url: "https://manpages.debian.org/trixie/ufw/ufw.8.en.html",
      },
      {
        label: "Kernel journal matching",
        url: "https://manpages.debian.org/trixie/systemd/journalctl.1.en.html",
      },
      {
        label: "rsyslog rules",
        url: "https://manpages.debian.org/trixie/rsyslog/rsyslog.conf.5.en.html",
      },
    ],
  },
  {
    slug: "haproxy",
    name: "HAProxy requests",
    category: "Network services",
    icon: "network",
    summary:
      "Connect a client request to the backend and server selected by the proxy.",
    format: "HTTP or TCP logs",
    paths: [
      [
        "/var/log/haproxy.log*",
        "Common dedicated destination with local syslog routing.",
      ],
      [
        "/etc/haproxy/haproxy.cfg",
        "Check the log destination, mode and format.",
      ],
      [
        "/etc/rsyslog.d/49-haproxy.conf",
        "Look for a dedicated file or remote route.",
      ],
    ],
    fields: [
      [
        "Frontend and backend/server",
        "Identify where the connection arrived and which upstream served it.",
      ],
      [
        "Timers and termination state",
        "Interpret in the configured format. TCP mode need not include an HTTP request.",
      ],
    ],
    limit:
      "Client addresses may represent another proxy. Check the trusted forwarding chain.",
    observation:
      "The same local GET appeared in HAProxy and Nginx. HAProxy named the selected backend and server.",
    offline: [
      "Inspect a copied proxy log",
      "tail -n 30 -- ./haproxy.log",
      "Confirm the log format before interpreting timers.",
    ],
    live: [
      "Read local HAProxy logs",
      "tail -n 30 /var/log/haproxy.log",
      "If absent, check log destinations and remote syslog. Service events can appear separately in journald.",
    ],
    related: ["web-requests", "syslog", "ufw"],
    sources: [
      {
        label: "HAProxy logging formats",
        url: "https://docs.haproxy.org/3.0/configuration.html",
      },
      {
        label: "rsyslog destinations",
        url: "https://manpages.debian.org/trixie/rsyslog/rsyslog.conf.5.en.html",
      },
    ],
  },
  {
    slug: "remote-support",
    name: "AnyDesk and RustDesk",
    category: "Network services",
    icon: "remote-access",
    summary:
      "Distinguish a connection request from an accepted remote support session.",
    format: "Application traces",
    paths: [
      [
        "~/.anydesk/anydesk.trace",
        "AnyDesk user trace. Check custom client names.",
      ],
      ["/var/log/anydesk.trace", "System trace on installed Linux clients."],
      [
        "~/.local/share/logs/RustDesk/server/*.log",
        "Controlled-side RustDesk logs. Check the service account too.",
      ],
    ],
    fields: [
      [
        "Peer and direction",
        "Match the peer ID and local role across devices.",
      ],
      [
        "Session state",
        "Look for acceptance, activity and disconnection around the same session.",
      ],
    ],
    limit:
      "Trace wording varies by version. A request or installed client cannot establish remote control.",
    offline: [
      "Find session clues",
      "grep -Ei 'connect|session|accept|disconnect' ./anydesk.trace | tail -n 30",
      "Substitute a copied RustDesk log as needed. Review adjacent records for context.",
    ],
    live: [
      "List user trace files",
      'ls -lt -- "$HOME/.anydesk" "$HOME/.local/share/logs/RustDesk/server"',
      "A missing directory can mean a different user, package or installation mode.",
    ],
    related: ["users-groups", "linux-audit", "systemd-journal"],
    sources: [
      {
        label: "AnyDesk trace paths",
        url: "https://support.anydesk.com/docs/trace-files",
      },
      {
        label: "RustDesk log locations",
        url: "https://github.com/rustdesk/rustdesk/wiki/FAQ/6891927e785a65f393ff520cc49c911153defdd4",
      },
      {
        label: "RustDesk reader",
        url: "https://github.com/fox-it/dissect.target/blob/a5d10e4355ff64dda79e90bb7643550c688948a5/dissect/target/plugins/apps/remoteaccess/rustdesk.py",
      },
    ],
  },
];
