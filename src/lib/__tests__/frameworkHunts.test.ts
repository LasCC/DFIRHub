import { spawnSync } from "node:child_process";

import { describe, expect, it } from "vitest";

import { frameworks } from "../frameworks";

// Synthetic, redacted log records. Pass them only on stdin to ripgrep.
const runKey = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;
const logon =
  'schtasks /create /tn "SystemUpdate" /tr "[redacted]" /sc onlogon /rl highest /f';
const agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
const capture = "ip link show eth0\twhich tcpdump\ttcpdump -U -i eth0 -w -";
const boundary = "multipart/form-data; boundary=----shannonPhp2shellProbe";

const records: Record<string, string[]> = {
  "root-request-after-a-block-or-rate-limit": [
    '"GET / HTTP/1.1" 429 - "-" "artex-health-check"',
  ],
  "optional-assessment-label-in-web-requests": [
    "ARTEX-Assessment/1.0 (engagement=case-42)",
  ],
  "packet-capture-sequence-over-one-ssh-connection": [
    capture,
    capture + " 'port 53'",
  ],
  "web-shell-requests-and-connection-tests": [
    "Mozilla/5.0 (compatible; CyberStrikeAI-WebShell/1.0)",
    '"POST /app HTTP/1.1" 200 11 "-" "Mozilla/5.0 (compatible; CyberStrikeAI-WebShell/1.0)"',
    "echo __CSAI_PROBE_ab12ef56_mj12fk4i__",
  ],
  "os-probe-before-web-shell-file-operations": ["echo :OSPROBE_%OS%:END"],
  "sql-files-staged-by-the-web-shell-client": [
    "/tmp/.csai_sql_4829.sql",
    "/tmp/.csai_sql_$$.sql",
  ],
  "http-check-ins-and-task-polls": [
    JSON.stringify({ "User-Agent": agent, "X-Implant-Token": "[redacted]" }),
    JSON.stringify({ "x-implant-token": "[redacted]", "User-Agent": agent }),
  ],
  "tcp-beacon-handshake-csb1": ["43534231000001004142434445464748"],
  "task-ids-on-a-plaintext-tcp-shell": ["echo __C2_DONE_t_0123456789abcd__"],
  "bash-check-in-loop-using-curl": [
    'H="X-Implant-Token: [redacted]" … T=$(curl -fsSk -H "$H" -G "$URL/tasks?session_id=$SID"',
  ],
  "systemupdate-in-the-user-run-key": [
    `reg.exe add ${runKey} /v SystemUpdate /t REG_SZ /d [redacted] /f`,
  ],
  "systemupdate-logon-task": [
    logon,
    'cmd.exe /c "' + logon.replaceAll('"', '\\"') + '"',
  ],
  "per-user-systemupdate-launchagent": [
    "/Users/example/Library/LaunchAgents/com.apple.systemupdate.plist",
  ],
  "user-crontab-entry-at-startup": [
    "(crontab -l 2>/dev/null; echo '@reboot /[redacted] &') | sort -u | crontab -",
  ],
  "bash-startup-file-append": ["(nohup /[redacted] &>/dev/null &) # cs"],
  "temporary-executable-with-a-numeric-suffix": [
    "/tmp/.cs_1767000000000000000",
    String.raw`C:\Windows\Temp\.cs_1767000000000000000.exe`,
  ],
  "screen-capture-in-powershell-logs": [
    "$g.CopyFromScreen([System.Windows.Forms.Screen]::PrimaryScreen.Bounds.Location ... $b.Save($m,[System.Drawing.Imaging.ImageFormat]::Png)",
  ],
  "temporary-screen-capture-on-unix-hosts": [
    "screencapture -x /tmp/.cs_ss.png && base64 /tmp/.cs_ss.png",
  ],
  "hexstrike-http-client-in-web-requests": [
    "User-Agent: HexStrike-HTTP-Framework/1.0 (Advanced Security Testing)",
  ],
  "hexstrike-browser-visits-in-web-logs": [
    "HexStrike-BrowserAgent/1.0 (Security Testing)",
  ],
  "form-field-marker-after-a-browseragent-visit": ["%3ChexstrikeXSSTest123%3E"],
  "engagement-header-in-application-traffic": [
    "X-OpenHack-Engagement: c181b973-a184-44da-a21c-ca45367209d5",
  ],
  "three-ph4-requests-before-the-crawl": [
    "GET /ph4-123456789a HTTP/1.1",
    "GET /api/ph4-fedcba9876",
    "GET /ph4-12345678/12345678",
  ],
  "same-token-in-two-api-discovery-requests": ["/api/nx-0123456789abcdef"],
  "browser-verification-token-in-two-requests": [
    "/pswxss0123456789abcdef",
    "/?a=pswxssctlpswxss0123456789abcdef",
  ],
  "reflection-check-before-browser-verification": ['pstest"><x-ps-reflect>'],
  "control-value-in-login-or-directory-searches": ["nx_nonexistent_zzq"],
  "marker-in-a-query-or-a-separate-response-header": [
    "X-Pentestswarm-CRLF: injected",
  ],
  "pentest-swarm-hostname-in-headers-and-redirects": [
    "Origin: https://evil.pentestswarm.invalid",
  ],
  "xml-verification-marker-in-a-request-body": [
    "<!DOCTYPE pstest [<!ENTITY xxe SYSTEM [redacted]",
  ],
  "cache-canary-and-repeated-request-key": [
    "X-Forwarded-Host: rdmn0123456789.redamon-poc.invalid",
    "/?rdmncb=cb0123456789ab",
  ],
  "authenticated-and-anonymous-reads-of-the-same-cache-url": [
    "/account/rdmn012345.css?rdmncb=12345678",
  ],
  "rdmnnoop-in-http-method-logs": ["RDMNNOOP / HTTP/1.1"],
  "paired-waf-checks-by-hostname-and-ip": [
    "GET /?rdmnwafprobe=example HTTP/1.1",
  ],
  "redamon-client-name-in-an-mcp-handshake": [
    '{"clientInfo":{"name":"RedAmon-AISurfaceRecon","version":"1.0"}}',
  ],
  "javascript-downloads-and-endpoint-checks-in-web-logs": [
    "Mozilla/5.0 (compatible; RedAmon-JsRecon/1.0)",
  ],
  "redamon-domain-ownership-and-wildcard-checks": [
    "_redamon-verify.example.invalid.",
  ],
  "root-request-during-a-subdomain-check": [
    "Mozilla/5.0 (compatible; RedAmon/4.7)",
  ],
  "workspace-import-and-tradecraft-page-reads": ["RedAmon-WorkspaceImport/1.0"],
  "php-check-in-incoming-request-headers": [boundary + "a".repeat(32)],
  "task-shell-wrapper-in-docker-exec-records": [
    "read -r adj 2>/dev/null </proc/self/oom_score_adj && echo $((adj + 1)) 2>/dev/null >/proc/self/oom_score_adj",
  ],
  "flow-containers-and-their-work-volumes": [
    "acme-pentagi-terminal-42",
    "pentagi-terminal-42-data",
  ],
  "uploaded-files-and-copies-pulled-from-the-worker": [
    "/opt/pentagi/data/flow-42-data/uploads/a",
  ],
  "pages-captured-by-the-browser-tool": [
    "screenshots/flow-5/screenshot-1761234567.png",
  ],
  "tool-arguments-and-results-sent-to-graphiti": [
    "PentAGI tool execution in flow 11",
  ],
  "searches-sent-to-searxng": [
    '"GET /search?format=json&q=example HTTP/1.1" 200 11 "-" "PentAGI/1.0"',
    '"GET /search?categories=web&format=json HTTP/2" 200 - "-" "PentAGI/1.0"',
  ],
  "trial-launcher-and-working-directories": [
    "/bin/pentestgpt-agent",
    "pentestgpt_agent.trial",
  ],
  "trial-scope-and-outcome": ['{"pentestgpt_agent_version":"example"}'],
  "sqlite-observations-and-recorded-commands": [
    '{"sequence":1,"type":"command_run"}',
  ],
  "local-command-output-from-the-v1-agent": [
    '{"type": "command", "output_file": "commands/0123.txt"}',
  ],
  "legacy-interactive-transcript": ["/tmp/pentestGPT_log_1700000000.1.txt"],
  "php-check-report-on-the-scanning-host": ["reports/php2shell-report.json"],
  "docker-worker-labels-and-target-url": [
    '{"shannon.workflow-id":"id","shannon.workspace":"example"}',
  ],
  "scan-timeline-in-the-controller-workspace": ["Shannon Pentest - Scan Log"],
  "local-scan-history-and-tool-results": ["strix_runs/test/.state/agents.db"],
  "interactive-terminal-process": [String.raw`C:\Tools\strix-tui.exe`],
  "temporary-copy-of-local-source-files": ["/tmp/strix-source-example.zip"],
  "source-upload-to-strix-cloud": [
    '{"file_name":"strix-source-0123456789ab.zip"}',
  ],
  "sandbox-container-and-exposed-host-directories": [
    "ghcr.io/usestrix/strix-sandbox:1.4.2",
  ],
  "sandbox-shells-linked-to-an-agent": ["STRIX_AGENT_ID=agent_123"],
};

const nearMisses = [
  "SystemUpdate",
  runKey,
  logon.replace("onlogon", "daily"),
  "dind-cleanup.service",
  "/usr/local/bin/dind-cleanup",
  "MAX_AGE_HOURS",
  "git/2.43.0",
  "Mozilla/5.0 Chrome/124.0.0.0",
  "GET / HTTP/1.1",
  '"GET / HTTP/1.1" 200 11 "artex-health-check" "browser"',
  '"GET / HTTP/1.1" 200 11 "Mozilla/5.0 (compatible; CyberStrikeAI-WebShell/1.0)" "browser"',
  "Mozilla/5.0 (compatible; CyberStrikeAI-WebShell/1.0) extra",
  "ip link show eth0",
  "which tcpdump",
  capture + " -v",
  "/tmp/.cs_123",
  "/tmp/.csai_sql_42.sql.bak",
  "/tmp/.cs_ss.png",
  "CSB1",
  "43534231000001014142434445464748",
  "X-Implant-Token: [redacted]",
  agent,
  "X-OpenHack-Engagement: demo",
  "GET /api/ph4-test",
  "POST /ph4-123456789a",
  "GET /api/nx-123",
  "pstest--<x-ps-reflect>",
  "Referer: https://example.invalid/?rdmnwafprobe=test",
  "GET /?rdmnwafprobe=test&url=x HTTP/1.1",
  "GET /?rdmncb=12345678",
  "Referer: https://evil.pentestswarm.invalid/pstest",
  "User-Agent: RedAmon-WorkspaceImport/1.01",
  "Referer: HexStrike-BrowserAgent/1.0 (Security Testing)",
  boundary + "a".repeat(31),
  boundary + "a".repeat(32) + "-extra",
  "pentagi-terminal-42-backup",
  '"GET /search?format=json HTTP/1.1" 200 11 "PentAGI/1.0" "browser"',
  "PentAGI/1.0",
  "read -r adj 2>/dev/null </proc/self/oom_score_adj",
  "pentestgpt-agent-audit",
  "strix.log",
];

describe("framework hunts", () => {
  const findings = frameworks.flatMap((p) => p.findings);
  it("has positive examples for every target pattern", () => {
    for (const f of findings.filter((entry) => entry.scope === "Target")) {
      if (f.hunt.engine !== "ripgrep") {
        continue;
      }
      expect(records[f.id]?.length, f.id).toBeGreaterThan(0);
    }
    for (const id of Object.keys(records)) {
      expect(
        findings.some((f) => f.id === id),
        id
      ).toBe(true);
    }
  });

  it.runIf(spawnSync("rg", ["--version"]).status === 0)(
    "matches the expected records and rejects partial markers on LF and CRLF exports",
    () => {
      for (const { id, hunt } of findings) {
        if (hunt.engine !== "ripgrep") {
          continue;
        }
        const positives = records[id] ?? [];
        const lines = [...positives, ...nearMisses];
        const input = lines.join("\r\n") + "\r\n" + lines.join("\n") + "\n";
        const result = spawnSync(
          "rg",
          ["--no-config", "--crlf", "-n", "-e", hunt.pattern, "-"],
          { encoding: "utf-8", input }
        );
        expect(result.status, id + " " + result.stderr).toBe(
          positives.length ? 0 : 1
        );
        const numbers = [...result.stdout.matchAll(/^(?<line>\d+):/gmu)].map(
          (m) => Number(m.groups?.line)
        );
        const expected = positives.map((_, i) => i + 1);
        expect(numbers, id).toEqual([
          ...expected,
          ...expected.map((n) => n + lines.length),
        ]);
      }
    }
  );
});
