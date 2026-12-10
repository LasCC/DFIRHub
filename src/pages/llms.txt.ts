import type { APIRoute } from "astro";

import { getArtifactInsight } from "../lib/artifactInsights";
import {
  getEventLogInsight,
  getEventsWithInsights,
} from "../lib/eventLogInsights";
import { loadEventLogEvents } from "../lib/eventlogs";
import { loadAllTargets } from "../lib/kapefiles";
import { isThinRegistryArtifact, loadRegistryArtifacts } from "../lib/registry";
import { SITE_URL } from "../lib/site";

const SITE_SUMMARY =
  "DFIRHub is a free reference for digital forensics and incident response (DFIR) on Windows. It explains where forensic artifacts live and what they prove, what each Windows event ID means and what to check in it, which registry keys matter, and how to collect and parse them with KAPE, EvtxECmd and RECmd.";

const TOOLS = [
  {
    description:
      "Convert Sigma detection rules to Splunk, Microsoft Sentinel (KQL), Elastic, CrowdStrike and other query languages in the browser with pySigma.",
    name: "Sigma rule converter",
    path: "/converter",
  },
  {
    description:
      "Build a KAPE command line from presets, targets and modules, with the output ready to copy.",
    name: "KAPE command builder",
    path: "/builder",
  },
  {
    description: "Search and filter every KAPE target by category and path.",
    name: "Forensic artifacts",
    path: "/artifacts",
  },
  {
    description: "KAPE compound targets such as KapeTriage and SANS_Triage.",
    name: "Collections",
    path: "/collections",
  },
  {
    description:
      "Windows event IDs with what each field means, sample XML and PowerShell queries to find them.",
    name: "Windows event logs",
    path: "/eventlogs",
  },
  {
    description:
      "Windows registry artifacts with what each one proves, the key paths, and reg query and PowerShell to read them.",
    name: "Registry artifacts",
    path: "/registry",
  },
];

const toLink = (name: string, path: string, description: string) =>
  `- [${name}](${SITE_URL}${path}): ${description}`;

function listArtifactPages(): string[] {
  return loadAllTargets().flatMap((target) => {
    const insight = getArtifactInsight(target.slug);
    return insight
      ? [toLink(target.name, `/artifact/${target.slug}`, insight.proves)]
      : [];
  });
}

function listEventPages(): string[] {
  return getEventsWithInsights().map((event) =>
    toLink(
      `Event ID ${event.eventId}: ${event.title} (${event.channelLabel})`,
      `/eventlogs/${event.slug}`,
      getEventLogInsight(event.slug)?.answer ?? event.title
    )
  );
}

function listRegistryPages(): string[] {
  return loadRegistryArtifacts()
    .filter((artifact) => !isThinRegistryArtifact(artifact))
    .map((artifact) =>
      toLink(
        artifact.name,
        `/registry/${artifact.slug}`,
        artifact.summary || artifact.category
      )
    );
}

function buildLlmsText(): string {
  const eventCount = loadEventLogEvents().length;
  return [
    "# DFIRHub",
    "",
    `> ${SITE_SUMMARY}`,
    "",
    "Content comes from the open source KapeFiles, EvtxECmd maps and RECmd batch files by Eric Zimmerman and contributors, with DFIRHub notes on what each item proves.",
    "",
    "## Tools and sections",
    "",
    ...TOOLS.map((tool) => toLink(tool.name, tool.path, tool.description)),
    "",
    "## Key Windows event IDs",
    "",
    `Each page explains the event, what to check, how attacker activity shows up and how to turn on the logging. ${eventCount} event pages in total at ${SITE_URL}/eventlogs.`,
    "",
    ...listEventPages(),
    "",
    "## Key forensic artifacts",
    "",
    ...listArtifactPages(),
    "",
    "## Optional",
    "",
    ...listRegistryPages(),
    "",
  ].join("\n");
}

export const GET: APIRoute = () =>
  new Response(buildLlmsText(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
