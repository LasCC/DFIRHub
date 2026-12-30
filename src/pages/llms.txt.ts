import type { APIRoute } from "astro";

import { catalogs } from "../lib/evidence";
import { eventLogPages } from "../lib/families/eventLog";
import { evidencePages } from "../lib/families/evidence";
import { frameworkPages } from "../lib/families/framework";
import { artifactPages } from "../lib/families/kape";
import type { ReferencePage } from "../lib/families/page";
import { registryPages } from "../lib/families/registry";
import {
  ARTIFACTS_PATH,
  AI_FRAMEWORK_PATH,
  CLOUD_PATH,
  COLLECTIONS_PATH,
  CONVERTER_PATH,
  DASHBOARD_PATH,
  EVENTLOG_INDEX_PATH,
  LINUX_INDEX_PATH,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  REGISTRY_INDEX_PATH,
} from "../lib/routes";
import { SITE_URL } from "../lib/site";

const SITE_SUMMARY =
  "DFIRHub is a free digital forensics and incident response reference for Windows, Linux, containers, Kubernetes, cloud services and AI frameworks. It explains evidence locations, log fields and collection limits, with PowerShell and shell queries for analysis.";

const TOOLS = [
  {
    description:
      "Search the reference library, preview locations and bookmark artifacts in this browser.",
    name: "Forensics dashboard",
    path: DASHBOARD_PATH,
  },
  {
    description:
      "Convert Sigma detection rules to Splunk, Microsoft Sentinel (KQL), Elastic, CrowdStrike and other query languages in the browser with pySigma.",
    name: "Sigma rule converter",
    path: CONVERTER_PATH,
  },
  {
    description: "Search Windows forensic artifacts by category and path.",
    name: "Forensic artifacts",
    path: ARTIFACTS_PATH,
  },
  {
    description:
      "Trace sessions, commands, account changes and scheduled jobs with Linux logs and configuration files.",
    name: "Linux artifacts",
    path: LINUX_INDEX_PATH,
  },
  {
    name: "Container artifacts",
    path: CONTAINERS_PATH,
    description: "Check Docker activity, image identity and CRI records.",
  },
  {
    name: "Kubernetes artifacts",
    path: KUBERNETES_PATH,
    description: "Trace API requests, pod status and node logs.",
  },
  {
    name: "Cloud artifacts",
    path: CLOUD_PATH,
    description:
      "Trace sign-ins, resource changes and data access with offline jq queries.",
  },
  {
    name: "AI framework artifacts",
    path: AI_FRAMEWORK_PATH,
    description:
      "Match evidence on a target, controller or worker to a specific framework revision. Download the target-only hunts as JSON.",
  },
  {
    description: "Find collections by name or included artifact.",
    name: "Collections",
    path: COLLECTIONS_PATH,
  },
  {
    description:
      "Windows event IDs with what each field means, sample XML and PowerShell queries to find them.",
    name: "Windows event logs",
    path: EVENTLOG_INDEX_PATH,
  },
  {
    description:
      "Windows registry artifacts with what each one proves, the key paths, and reg query and PowerShell to read them.",
    name: "Registry artifacts",
    path: REGISTRY_INDEX_PATH,
  },
];

const toLink = (name: string, path: string, description: string) =>
  `- [${name}](${SITE_URL}${path}): ${description}`;

function listPages(pages: { props: { page: ReferencePage } }[]): string[] {
  return pages.flatMap(({ props: { page } }) => {
    const { link, path } = page;
    return link ? [toLink(link.name, path, link.description)] : [];
  });
}

function buildLlmsText(): string {
  const events = eventLogPages();
  const evidence = evidencePages();
  return [
    "# DFIRHub",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    "Windows references combine DFIRHub collection targets and guidance with KapeFiles, EvtxECmd maps and RECmd batch files by Eric Zimmerman and contributors.",
    "",
    "## Tools and sections",
    "",
    ...TOOLS.map((tool) => toLink(tool.name, tool.path, tool.description)),
    "",
    "## Key Windows event IDs",
    "",
    `Check the provider and channel before interpreting an event ID. The catalog covers ${events.length} event records at ${SITE_URL}${EVENTLOG_INDEX_PATH}.`,
    "",
    ...listPages(events),
    "",
    "## Key forensic artifacts",
    "",
    ...listPages(artifactPages()),
    "",
    ...catalogs.flatMap(({ kind, id }) => [
      `## ${kind} forensic artifacts`,
      "",
      ...listPages(evidence.filter(({ params }) => params.platform === id)),
      "",
    ]),
    "",
    "## AI framework profiles",
    "",
    toLink(
      "Target hunts (JSON)",
      `${AI_FRAMEWORK_PATH}/target-hunts.json`,
      "Evidence to look for on an affected system."
    ),
    toLink(
      "All framework evidence (JSON)",
      `${AI_FRAMEWORK_PATH}/evidence.json`,
      "Includes controller and worker records."
    ),
    "",
    ...listPages(frameworkPages()),
    "",
    "## Optional",
    "",
    ...listPages(registryPages()),
    "",
  ].join("\n");
}

export const GET: APIRoute = () =>
  new Response(buildLlmsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
