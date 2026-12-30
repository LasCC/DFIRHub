import {
  ARTIFACTS_PATH,
  AI_FRAMEWORK_PATH,
  CLOUD_PATH,
  COLLECTIONS_PATH,
  CONVERTER_PATH,
  DASHBOARD_PATH,
  EVENTLOG_INDEX_PATH,
  HOME_PATH,
  LINUX_INDEX_PATH,
  CONTAINERS_PATH,
  KUBERNETES_PATH,
  REGISTRY_INDEX_PATH,
} from "./routes";

interface NavItem {
  key:
    | "dashboard"
    | "home"
    | "artifacts"
    | "linux"
    | "containers"
    | "kubernetes"
    | "ai-framework"
    | "cloud"
    | "collections"
    | "registry"
    | "eventlogs"
    | "converter";
  href: string;
  label: string;
  shortcut: string;
  quickLabel?: string;
}

export const NAV_PREFIX = "g";
export const CATALOG_CATEGORY_CHANGE = "dfir:catalog-category";

export interface NavShortcut extends Pick<NavItem, "key" | "label" | "href"> {
  keys: [string, string];
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: ARTIFACTS_PATH,
    key: "artifacts",
    label: "Windows artifacts",
    shortcut: "a",
  },
  {
    href: LINUX_INDEX_PATH,
    key: "linux",
    label: "Linux artifacts",
    shortcut: "l",
  },
  {
    href: CONTAINERS_PATH,
    key: "containers",
    label: "Containers",
    shortcut: "t",
  },
  {
    href: KUBERNETES_PATH,
    key: "kubernetes",
    label: "Kubernetes",
    shortcut: "k",
  },
  {
    href: CLOUD_PATH,
    key: "cloud",
    label: "Cloud",
    shortcut: "o",
    quickLabel: "Cloud artifacts",
  },
  {
    href: AI_FRAMEWORK_PATH,
    key: "ai-framework",
    label: "AI Framework",
    shortcut: "f",
  },
  {
    href: REGISTRY_INDEX_PATH,
    key: "registry",
    label: "Registry",
    shortcut: "r",
    quickLabel: "Registry artifacts",
  },
  {
    href: EVENTLOG_INDEX_PATH,
    key: "eventlogs",
    label: "Event logs",
    shortcut: "e",
  },
  {
    href: COLLECTIONS_PATH,
    key: "collections",
    label: "Collections",
    shortcut: "c",
  },
  {
    href: CONVERTER_PATH,
    key: "converter",
    label: "Converter",
    shortcut: "s",
  },
];

// Feature AI Framework on the homepage without reordering workspace shortcuts.
export const LANDING_NAV_ITEMS = NAV_ITEMS.toSorted(
  (a, b) => Number(b.key === "ai-framework") - Number(a.key === "ai-framework")
);

export const DASHBOARD_ITEM: NavItem = {
  href: DASHBOARD_PATH,
  key: "dashboard",
  label: "Dashboard",
  shortcut: "d",
};

const HOME_ITEM: NavItem = {
  href: HOME_PATH,
  key: "home",
  label: "Home",
  shortcut: "h",
};

export const NAV_SHORTCUTS: NavShortcut[] = [
  DASHBOARD_ITEM,
  ...NAV_ITEMS,
  HOME_ITEM,
].map(({ href, key, label, quickLabel = label, shortcut }) => ({
  description: `Go to ${quickLabel.toLowerCase()}`,
  href,
  key,
  keys: [NAV_PREFIX, shortcut],
  label: quickLabel,
}));
