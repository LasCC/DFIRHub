import { describe, expect, it } from "vitest";

import { catalogMatches } from "../../components/artifacts/catalogMatches";
import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import {
  lookupKind,
  searchDevIndex,
  searchLookupIndex,
} from "../../components/search/lookupIndex";
import { buildDirectory } from "../dashboard";
import { loadEventLogEvents } from "../eventlogs";
import { catalogEntries, catalogs } from "../evidence";
import { frameworks } from "../frameworks";
import { getHomepageData } from "../homepage";
import { buildHomeSearchIndex } from "../homeSearch";
import { getCompoundTargets, getIndividualTargets } from "../kapefiles";
import { NAV_ITEMS } from "../navigation";
import { referenceQuery } from "../referenceQuery";
import { RESULT_KINDS } from "../references";
import { loadRegistryArtifacts } from "../registry";
import {
  AI_FRAMEWORK_PATH,
  artifactPath,
  ARTIFACTS_PATH,
  CLOUD_PATH,
  CONTAINERS_PATH,
  eventLogPath,
  KUBERNETES_PATH,
  LINUX_INDEX_PATH,
  REGISTRY_INDEX_PATH,
  registryPath,
} from "../routes";

const index = buildHomeSearchIndex();
const rows = buildDirectory();

describe("published search indexes", () => {
  it.each([
    ["Artifact", getIndividualTargets().map(({ slug }) => artifactPath(slug))],
    ["Collection", getCompoundTargets().map(({ slug }) => artifactPath(slug))],
    ["Registry", loadRegistryArtifacts().map(({ slug }) => registryPath(slug))],
    ["EventLog", loadEventLogEvents().map(({ slug }) => eventLogPath(slug))],
    ...catalogs.map(
      ({ kind, id }) =>
        [kind, catalogEntries(id).map(({ href }) => href)] as const
    ),
    ["AI Framework", frameworks.map(({ href }) => href)],
  ] as const)(
    "lists every %s reference on the homepage and dashboard",
    (type, paths) => {
      const urls = paths.toSorted();
      expect(
        index
          .filter((item) => lookupKind(item) === type)
          .map(({ h }) => h)
          .toSorted()
      ).toEqual(urls);
      expect(
        filterDirectory(rows, { ...initialQuery, type })
          .map(({ url }) => url)
          .toSorted()
      ).toEqual(urls);
    }
  );

  it("shows a collection's direct path at home and its members on the dashboard", () => {
    const url = "/artifact/sophos";
    const home = index.find((item) => item.h === url);
    expect(home?.w).toBe("C:\\ProgramData\\Sophos\\*\\Logs\\");
    expect(home?.paths).toBeUndefined();
    expect(home?.detail?.pathCount).toBeGreaterThan(1);
    expect(rows.find((row) => row.url === url)?.location).toBe(
      "ApplicationEvents"
    );
  });

  it("keeps the offline key when Windows has no live registry root", () => {
    const url = "/registry/user-accounts-sam";
    const key = "SAM\\Domains\\Account\\Users";
    expect(index.find((item) => item.h === url)?.w).toBe(key);
    expect(rows.find((row) => row.url === url)?.location).toBe(key);
  });

  it("gives Quick find a full event title and field count before Pagefind runs", () => {
    const { hits } = searchDevIndex(index, {
      category: null,
      debounceTimeoutMs: 120,
      kind: "EventLog",
      limit: 1,
      query: "Event 4624",
    });
    expect(hits[0]).toMatchObject({
      title: "Event ID 4624: Successful logon",
      kind: "EventLog",
      location: "Security.evtx",
      category: "Event log",
    });
    expect(hits[0].pathCount).toBeGreaterThan(1);
  });

  function expectMatch(q: string, url: string, type = initialQuery.type) {
    expect(
      searchLookupIndex(index, q).map((hit) => hit.h),
      q
    ).toContain(url);
    expect(
      filterDirectory(rows, { ...initialQuery, type, q }).map((row) => row.url),
      q
    ).toContain(url);
  }

  it("finds AI clients, files and table names across platforms", () => {
    for (const [q, url] of [
      ["opencode.db", "/artifact/opencode"],
      ["session_v2", "/linux/opencode-sessions"],
      ["Windsurf Windows", "/artifact/windsurf"],
      ["Windsurf Linux", "/linux/windsurf-cascade"],
      ["ChatGPT Windows", "/artifact/chatgpt"],
      ["ChatGPT Linux", "/linux/chatgpt-exports"],
      ["Claude Code Windows", "/artifact/claudecode"],
      ["Claude Code Linux", "/linux/claude-sessions"],
    ]) {
      expectMatch(q, url);
    }
  });

  it("finds collector names, alternate locations and provider fields", () => {
    for (const [q, url] of [
      ["crictl", "/containers/cri-inventory"],
      ["hostconfig.json", "/containers/docker-mounts"],
      ["repodigests", "/containers/image-identity"],
      ["pods/exec", "/kubernetes/api-audit"],
      ["k8s", "/kubernetes/cri-logs"],
      ["ownerreferences", "/kubernetes/owner-chain"],
      ["assumerole", "/cloud/aws-sts"],
      ["storagebloblogs", "/cloud/azure-blob"],
      ["tabledataread", "/cloud/gcp-bigquery"],
      ["gcp", "/cloud/gcp-activity"],
      ["authn_event_id", "/cloud/snowflake-access"],
    ]) {
      expectMatch(q, url);
    }
  });

  it("finds alternate locations and fields with the Linux filter", () => {
    for (const [q, slug] of [
      ["/var/log/secure", "ssh-logins"],
      ["/var/log/wtmp.db", "wtmpdb"],
      ["transaction_history.sqlite", "dnf-history"],
      ["moz_historyvisits", "firefox-history"],
      ["/.config/mozilla/firefox", "firefox-history"],
      ["/.mozilla/firefox", "firefox-history"],
      ["sshd_config.d", "ssh-policy"],
      ["rc.local", "sysv-init"],
      ["auid", "linux-audit"],
      ["_boot_id", "systemd-journal"],
      ["randomizeddelaysec", "systemd-timers"],
    ]) {
      expectMatch(q, `/linux/${slug}`, "Linux");
    }
  });

  it.each([
    [
      String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`,
      "cyberstrikeai",
    ],
    ["SystemUpdate schtasks", "cyberstrikeai"],
    ["__CSAI_PROBE_", "cyberstrikeai"],
    ["artex-health-check", "artex"],
    ["RDMNNOOP", "redamon"],
    ["pswxssctlpswxss", "pentest-swarm"],
    ["RedAmon-JsRecon/1.0", "redamon"],
    ["model_providers.cairn.wire_api", "cairn"],
    ["cs-mcp-transfer-", "cobalt-strike"],
    ["/tmp/artex-shell-*.sock", "artex"],
    ["X-OpenHack-Engagement", "openhack"],
  ])("finds %s with the AI Framework filter", (q, slug) => {
    expectMatch(q, `/ai-framework/${slug}`, "AI Framework");
  });
});

describe("reference questions", () => {
  it.each([
    ["Event 4688", "/eventlogs/security/4688"],
    [
      "What does Windows Security Event ID: 4688 mean?",
      "/eventlogs/security/4688",
    ],
    ["EventID=4624", "/eventlogs/security/4624"],
    ["What is Event Code 4688 used for?", "/eventlogs/security/4688"],
    ["Where can I see failed logins on Windows?", "/eventlogs/security/4625"],
    [
      "Where can I see failed logins on SQL Server?",
      "/eventlogs/application/18456",
    ],
    ["Windows SQL Server failed logins", "/eventlogs/application/18456"],
    ["Who created a process on Windows?", "/eventlogs/security/4688"],
    ["Sysmon EID #1", "/eventlogs/sysmon/1"],
    ["failed SSH logins", "/linux/ssh-logins"],
    ["/var/log/auth.log", "/linux/ssh-logins"],
    ["/var/log/nginx/access.log", "/linux/nginx-access"],
    ["Failed SSH login attempts", "/linux/ssh-logins"],
    ["Where can I find the Tomcat access logs?", "/linux/tomcat-access"],
    ["Apache error logs", "/linux/apache-error"],
    ["Where is catalina.out?", "/linux/tomcat-catalina"],
    ["Nginx request ID", "/linux/request-ids"],
    ["Tomcat Manager deployments", "/linux/tomcat-deployments"],
    ["How do I find an IP in Apache logs?", "/linux/proxy-client-ip"],
    ["AI red team", "/linux/web-request-bursts"],
    ["BloodDesk Windows", "/artifact/blooddesk"],
    ["BloodDeskService", "/artifact/blooddesk"],
    ["BloodDesk recent.txt", "/artifact/blooddesk"],
    ["BloodDesk Linux identity.bin", "/linux/blooddesk"],
    ["blooddesk-host.service", "/linux/blooddesk-sessions"],
    ["KuKu Remote", "/artifact/kukuremote"],
    ["KuKuRemoteService", "/artifact/kukuremote"],
    ["kuku-remote-app.exe", "/artifact/kukuremote"],
    ["KuKu Remote RMM", "/artifact/kukuremote"],
    ["kuku-remote-agent.service", "/linux/kuku-remote"],
    ["Claude Code transcripts", "/linux/claude-sessions"],
    ["Codex session files", "/linux/codex-sessions"],
    ["Gemini CLI checkpoints", "/linux/gemini-checkpoints"],
    [
      "Kubernetes service account activity",
      "/kubernetes/service-account-activity",
    ],
    ["Docker container logs", "/containers/docker-output"],
    ["Docker exec history", "/containers/docker-exec"],
    ["Kubernetes pod logs", "/kubernetes/cri-logs"],
    ["k8s audit logs", "/kubernetes/api-audit"],
    ["Why did my pod restart?", "/kubernetes/pod-status"],
    ["Who ran kubectl exec?", "/kubernetes/pod-streams"],
  ])("finds %s on the homepage and dashboard", (q, url) => {
    expect(searchLookupIndex(index, q)[0]?.h).toBe(url);
    expect(
      filterDirectory(rows, { ...initialQuery, q }).map((row) => row.url)
    ).toContain(url);
  });

  it("keeps all channels with the same ID and excludes longer IDs and incidental mentions", () => {
    const hits = searchLookupIndex(index, "Event 1005");
    const urls = hits.map((hit) => hit.h);
    expect(urls).toContain("/eventlogs/windows-defender/1005");
    expect(urls).toContain("/eventlogs/wpd-mtpclassdriver/1005");
    expect(
      searchLookupIndex(index, "Event ID 1").every(
        (hit) => hit.k === "Event" && hit.n.startsWith("1 ")
      )
    ).toBe(true);
    expect(searchLookupIndex(index, "event 999999999")).toEqual([]);
    expect(searchLookupIndex(index, "Event 4688 Sysmon")).toEqual([]);
    expect(
      filterDirectory(rows, { ...initialQuery, q: "EID 4688", type: "Linux" })
    ).toEqual([]);
  });

  it("preserves literal search clues and requires all of them", () => {
    for (const token of [
      "*.pf",
      "pods/exec",
      "/var/log/auth.log",
      "/var/log/a file?",
      "c:\\program files\\event 1",
      "event_id",
      "--previous",
      "who",
    ]) {
      expect(referenceQuery(token).terms).toEqual([token]);
    }
    expect(searchLookupIndex(index, "tomcat impossible-clue")).toEqual([]);
    const events = [
      { eventId: "1", name: "process creation", search: "sysmon 1" },
      { eventId: "11", name: "file creation", search: "sysmon 11" },
      { eventId: "1", name: "clock", search: "system 1" },
    ];
    expect(catalogMatches(events, "What is Sysmon Event ID 1?")).toEqual([
      events[0],
    ]);
  });
});

describe("Featured artifacts", () => {
  const { topics, questions } = getHomepageData();
  const published = new Set(index.map((item) => item.h));

  it("connects the landing guide and a unique navigation shortcut to Linux", () => {
    const linux = NAV_ITEMS.find(({ key }) => key === RESULT_KINDS.Linux.nav);
    expect(linux?.href).toBe(LINUX_INDEX_PATH);
    expect(
      NAV_ITEMS.filter((item) => item.shortcut === linux?.shortcut)
    ).toHaveLength(1);
    const links = questions
      .flatMap((q) => q.links)
      .filter((link) => link.source === "linux");
    expect(links.length).toBeGreaterThan(0);
    for (const { href } of links) {
      expect(published.has(href), href).toBe(true);
    }
  });

  it("only sends readers to existing catalogs or references", () => {
    expect(new Set(topics.map((topic) => topic.id)).size).toBe(topics.length);
    for (const { href, links } of topics) {
      expect([
        AI_FRAMEWORK_PATH,
        ARTIFACTS_PATH,
        CLOUD_PATH,
        CONTAINERS_PATH,
        KUBERNETES_PATH,
        LINUX_INDEX_PATH,
        REGISTRY_INDEX_PATH,
        links[0].href,
      ]).toContain(href);
      expect(links).toHaveLength(4);
      expect(new Set(links.map((link) => link.href)).size).toBe(links.length);
      for (const link of links) {
        expect(published.has(link.href), link.href).toBe(true);
      }
    }
  });

  it("finds a suggested artifact for every example shown in the search bar", () => {
    for (const { example, links } of topics) {
      if (example) {
        const [result] = searchLookupIndex(index, example.toLowerCase());
        expect(
          links.map((link) => link.href),
          example
        ).toContain(result?.h);
      }
    }
  });
});
