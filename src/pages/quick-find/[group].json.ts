import type { APIRoute, InferGetStaticPropsType } from "astro";

import { buildDirectory } from "@/lib/dashboard";
import type { Reference } from "@/lib/dashboard";
import type { SearchHitKind, SearchSummary } from "@/lib/references";
import {
  artifactPath,
  eventLogPath,
  linuxPath,
  registryPath,
} from "@/lib/routes";

// The first pick in each library also appears in All. Keep some alternatives
// available for people who have already visited or saved these references.
const picks: Record<SearchHitKind, string[]> = {
  Artifact: [
    "prefetch",
    "amcache",
    "jumplists",
    "srum",
    "chrome",
    "mft",
    "powershellconsole",
    "windowstimeline",
    "recyclebin_infofiles",
  ].map(artifactPath),
  Registry: [
    "userassist",
    "usbstor",
    "recentdocs",
    "runmru",
    "run-ntuser",
    "typedpaths",
    "opensavepidlmru",
    "winlogon-shell",
    "network-drive-mru",
  ].map(registryPath),
  EventLog: [
    "security/4624",
    "security/4688",
    "system/7045",
    "security/4625",
    "powershell/4104",
    "sysmon/1",
    "security/1102",
    "security/4720",
    "sysmon/3",
  ].map(eventLogPath),
  Linux: [
    "ssh-logins",
    "shell-history",
    "sudo",
    "systemd-journal",
    "cron",
    "authorized-keys",
    "linux-audit",
    "login-records",
    "systemd-services",
  ].map(linuxPath),
  Container: [
    "/containers/docker-events",
    "/containers/docker-output",
    "/containers/docker-mounts",
    "/containers/image-identity",
    "/containers/docker-diff",
    "/containers/cri-inventory",
  ],
  Kubernetes: [
    "/kubernetes/pod-status",
    "/kubernetes/api-audit",
    "/kubernetes/kube-events",
    "/kubernetes/owner-chain",
    "/kubernetes/kubelet-journal",
    "/kubernetes/cri-logs",
  ],
  Cloud: [
    "/cloud/aws-cloudtrail",
    "/cloud/entra-signins",
    "/cloud/gcp-activity",
    "/cloud/azure-activity",
    "/cloud/m365-audit",
    "/cloud/github-audit",
    "/cloud/aws-s3",
    "/cloud/okta-system",
    "/cloud/gcp-bigquery",
  ],
  "AI Framework": [
    "artex",
    "cyberstrikeai",
    "cairn",
    "cobalt-strike",
    "hermes-agent",
    "openclaw",
    "hexstrike-ai",
    "pentagi",
    "shannon",
  ].map((slug) => "/ai-framework/" + slug),
  Collection: [
    "evidenceofexecution",
    "kapetriage",
    "webbrowsers",
    "registryhives",
    "filesystem",
    "minitimelinecollection",
    "remoteadmin",
    "combinedlogs",
    "cloudstorage_metadata",
  ].map(artifactPath),
};

function summary(row: Reference): SearchSummary {
  return {
    url: row.url,
    title:
      row.kind === "EventLog"
        ? row.name.replace(/^(?<id>\d+) · /u, "Event ID $<id>: ")
        : row.name,
    kind: row.kind,
    category: row.category,
    // Collection rows in the dashboard list their members, not a path.
    location: row.kind === "Collection" ? undefined : row.location,
    description: row.description,
  };
}

export function getStaticPaths() {
  const directory = buildDirectory().map(summary);
  const byUrl = new Map(directory.map((item) => [item.url, item]));
  const suggestions = Object.values(picks)
    .flat()
    .map((url) => byUrl.get(url))
    .filter((item) => item !== undefined);

  // Only a bookmark outside the starter set needs another library's data.
  const groups = Map.groupBy(directory, (item) => item.url.split("/")[1]);
  groups.set("suggestions", suggestions);
  return [...groups].map(([group, items]) => ({
    params: { group },
    props: { items },
  }));
}

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => Response.json(props.items);
