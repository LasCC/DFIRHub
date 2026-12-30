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
} from "./routes";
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
  category?: string;
}

export function sectionCards(): SectionCard[] {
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
      caption: `${aiFrameworkCount} forensic references`,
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
      caption: `${eventLogCount} Windows event IDs`,
    },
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

const images = new Map(
  sectionCards().map(({ path, heading, caption }) => [
    path,
    {
      image: `/og/pages/${sectionSlug(path)}.png`,
      imageAlt: `${heading} on DFIRHub (${caption})`,
    },
  ])
);

export function sectionMeta(path: string) {
  return images.get(path);
}
