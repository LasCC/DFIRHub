import { describe, expect, it } from "vitest";

import { catalogMatches } from "../../components/artifacts/catalogMatches";
import {
  filterDirectory,
  initialQuery,
} from "../../components/dashboard/directory";
import { searchLookupIndex } from "../../components/search/lookupIndex";
import { buildDirectory } from "../dashboard";
import { buildHomeSearchIndex } from "../homeSearch";
import { referenceQuery } from "../referenceQuery";

const index = buildHomeSearchIndex();
const rows = buildDirectory();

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
