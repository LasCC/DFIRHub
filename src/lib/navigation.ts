import {
  ARTIFACTS_PATH,
  BUILDER_PATH,
  COLLECTIONS_PATH,
  CONVERTER_PATH,
  EVENTLOG_INDEX_PATH,
  HOME_PATH,
  REGISTRY_INDEX_PATH,
} from "./routes";

interface NavItem {
  key:
    | "home"
    | "artifacts"
    | "collections"
    | "registry"
    | "eventlogs"
    | "builder"
    | "converter";
  href: string;
  label: string;
  shortcut: string;
  footerLabel?: string;
  quickLabel?: string;
}

export const NAV_PREFIX = "g";

export interface NavShortcut extends Pick<NavItem, "key" | "label" | "href"> {
  keys: [string, string];
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    footerLabel: "All Artifacts",
    href: ARTIFACTS_PATH,
    key: "artifacts",
    label: "Artifacts",
    shortcut: "a",
    quickLabel: "All artifacts",
  },
  {
    href: COLLECTIONS_PATH,
    key: "collections",
    label: "Collections",
    shortcut: "c",
  },
  {
    footerLabel: "Registry Artifacts",
    href: REGISTRY_INDEX_PATH,
    key: "registry",
    label: "Registry",
    shortcut: "r",
    quickLabel: "Registry artifacts",
  },
  {
    footerLabel: "Event Logs",
    href: EVENTLOG_INDEX_PATH,
    key: "eventlogs",
    label: "Event logs",
    shortcut: "e",
  },
  {
    footerLabel: "Command Builder",
    href: BUILDER_PATH,
    key: "builder",
    label: "Builder",
    shortcut: "b",
  },
  {
    footerLabel: "Sigma Converter",
    href: CONVERTER_PATH,
    key: "converter",
    label: "Converter",
    shortcut: "s",
  },
];

const HOME_ITEM: NavItem = {
  href: HOME_PATH,
  key: "home",
  label: "Home",
  shortcut: "h",
};

export const NAV_SHORTCUTS: NavShortcut[] = [HOME_ITEM, ...NAV_ITEMS].map(
  ({ href, key, label, quickLabel = label, shortcut }) => ({
    description: `Go to ${quickLabel.toLowerCase()}`,
    href,
    key,
    keys: [NAV_PREFIX, shortcut],
    label: quickLabel,
  })
);
