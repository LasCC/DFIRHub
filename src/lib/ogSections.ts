import { getEventLogEventsById } from "./eventlogs";
import type { EventLogEvent } from "./eventlogs";
import { eventChannelName } from "./eventLogTitles";
import { getSharedEventLogIds } from "./families/eventLog";
import { getCategories } from "./kapefiles";
import {
  ARTIFACTS_PATH,
  AI_FRAMEWORK_PATH,
  CLOUD_PATH,
  COLLECTIONS_PATH,
  DASHBOARD_PATH,
  EVENTLOG_INDEX_PATH,
  LINUX_INDEX_PATH,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  REGISTRY_INDEX_PATH,
  categoryPath,
  eventLogPath,
} from "./routes";
import { SITE_NAME } from "./site";
import { getSiteCounts } from "./siteCounts";

export interface SectionCard {
  path: string;
  source:
    | "artifacts"
    | "dashboard"
    | "collections"
    | "registry"
    | "eventlogs"
    | "linux"
    | "containers"
    | "kubernetes"
    | "ai-framework"
    | "cloud";
  heading: string;
  caption: string;
  label?: string;
  imageAlt?: string;
  category?: string;
}

// Keep long channel names readable on a two-line card. Alt text retains the
// exact labels and order from the chooser, including any logs omitted here.
const shortChannels: Record<string, string> = {
  "applocker-exe-and-dll": "AppLocker",
  "devicesetupmanager-admin": "DeviceSetupManager",
  "symantec-endpoint-protection-client": "Symantec",
  "terminalservices-localsessionmanager": "Remote Desktop",
};
const channelList = new Intl.ListFormat("en");

function eventChooserCard(id: number, events: EventLogEvent[]): SectionCard {
  const heading = `Event ID ${id}`;
  const channels = events.map((event) => event.channelLabel);
  const label = `${channels.length} Windows event logs`;
  const names = events.map(
    (event) => shortChannels[event.channelSlug] ?? eventChannelName(event)
  );
  const shown =
    names.length > 3
      ? [...names.slice(0, 2), `${names.length - 2} more`]
      : names;
  return {
    path: eventLogPath(String(id)),
    source: "eventlogs",
    label,
    heading,
    caption: channelList.format(shown),
    imageAlt: `${heading} in ${label} on ${SITE_NAME} (${channelList.format(channels)})`,
  };
}

function buildSectionCards(): SectionCard[] {
  const {
    totalTargets,
    registryCount,
    eventLogCount,
    collectionCount,
    linuxCount,
    containerCount,
    kubernetesCount,
    cloudCount,
    aiFrameworkCount,
    targetHuntCount,
  } = getSiteCounts();
  return [
    {
      path: DASHBOARD_PATH,
      source: "dashboard",
      heading: "Forensics dashboard",
      caption: "Artifacts, keys and event IDs",
    },
    {
      path: ARTIFACTS_PATH,
      source: "artifacts",
      heading: "Windows artifacts",
      caption: `${totalTargets} forensic references`,
    },
    {
      path: LINUX_INDEX_PATH,
      source: "linux",
      heading: "Linux artifacts",
      caption: `${linuxCount} forensic references`,
    },
    {
      path: CONTAINERS_PATH,
      source: "containers",
      heading: "Container artifacts",
      caption: `${containerCount} forensic references`,
    },
    {
      path: KUBERNETES_PATH,
      source: "kubernetes",
      heading: "Kubernetes artifacts",
      caption: `${kubernetesCount} forensic references`,
    },
    {
      path: CLOUD_PATH,
      source: "cloud",
      heading: "Cloud artifacts",
      caption: `${cloudCount} forensic references`,
    },
    {
      path: AI_FRAMEWORK_PATH,
      source: "ai-framework",
      heading: "AI framework artifacts",
      caption: `${aiFrameworkCount} frameworks and ${targetHuntCount} target hunts`,
    },
    {
      path: COLLECTIONS_PATH,
      source: "collections",
      heading: "Collections",
      caption: `${collectionCount} groups of related artifacts`,
    },
    {
      path: REGISTRY_INDEX_PATH,
      source: "registry",
      heading: "Windows Registry",
      caption: `${registryCount} keys and their values`,
    },
    {
      path: EVENTLOG_INDEX_PATH,
      source: "eventlogs",
      heading: "Event logs",
      caption: `${eventLogCount} channel-specific references covering ${getEventLogEventsById().size} unique IDs`,
    },
    ...getSharedEventLogIds().map(([id, events]) =>
      eventChooserCard(id, events)
    ),
    ...getCategories().map((category): SectionCard => ({
      path: categoryPath(category),
      source: category === "Compound" ? "collections" : "artifacts",
      category,
      heading:
        category === "Compound" ? "Compound targets" : `${category} artifacts`,
      caption: "File paths and collection methods",
    })),
  ];
}

export const sectionSlug = (path: string) => path.slice(1).replaceAll("/", "-");

// The PNG route and every page layout share the same catalog snapshot.
const cards = buildSectionCards();
export const sectionCards = () => cards;

const images = new Map(
  cards.map(({ path, heading, caption, imageAlt }) => [
    path,
    {
      image: `/og/pages/${sectionSlug(path)}.png`,
      imageAlt: imageAlt ?? `${heading} on ${SITE_NAME} (${caption})`,
    },
  ])
);

export function sectionMeta(path: string) {
  return images.get(path);
}
