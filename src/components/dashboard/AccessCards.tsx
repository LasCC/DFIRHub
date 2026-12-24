import { ArrowUpRight } from "lucide-react";
import type { CSSProperties } from "react";

import { referenceImage } from "@/lib/applicationIcons";
import { NAV_ITEMS } from "@/lib/navigation";
import type { getSiteCounts } from "@/lib/siteCounts";

import "./access.css";

export interface Shortcut {
  source: string;
  href: string;
  name: string;
  caption: string;
  shortcut?: string;
  description?: string;
}

export function sourceCards({
  totalTargets,
  registryCount,
  eventLogCount,
  linuxCount,
  containerCount,
  kubernetesCount,
  cloudCount,
  collectionCount,
  sigmaRuleCount,
}: ReturnType<typeof getSiteCounts>): Shortcut[] {
  const captions = {
    artifacts: [
      `${totalTargets} references`,
      "File locations and PowerShell queries for Windows and installed apps.",
    ],
    registry: [
      `${registryCount} entries`,
      "Registry keys, what their values mean, and how to read them.",
    ],
    eventlogs: [
      `${eventLogCount} events`,
      "Windows event IDs with field definitions and PowerShell queries.",
    ],
    linux: [
      `${linuxCount} artifacts`,
      "Trace logins, processes and file activity with paths and shell queries.",
    ],
    containers: [
      `${containerCount} artifacts`,
      "Check Docker events, mounts and file changes. Match containers to pods.",
    ],
    kubernetes: [
      `${kubernetesCount} artifacts`,
      "Follow API requests, pod restarts and ownership across a cluster.",
    ],
    cloud: [
      `${cloudCount} artifacts`,
      "Trace sign-ins and data access across AWS, Azure, Google Cloud and more.",
    ],
    collections: [
      `${collectionCount} collections`,
      "Compare file lists by task and copy the PowerShell commands you need.",
    ],
    converter: [
      `${sigmaRuleCount.toLocaleString("en-US")} Sigma rules`,
      "Convert a detection rule to a Splunk, KQL or Elastic query in your browser.",
    ],
  };
  return NAV_ITEMS.flatMap(({ key, label, href, shortcut }) => {
    if (key === "home" || key === "dashboard") {
      return [];
    }
    const [caption, description] = captions[key];
    return [
      {
        source: key,
        name: key === "converter" ? "Sigma converter" : label,
        href,
        shortcut,
        caption,
        description,
      },
    ];
  });
}

export function AccessCards({
  cards,
  landing = false,
}: {
  cards: Shortcut[];
  landing?: boolean;
}) {
  return (
    <div className={landing ? "access-cards landing-cards" : "access-cards"}>
      {cards.map(({ source, name, href, shortcut, caption, description }) => (
        <a
          className="access-card"
          data-source={source}
          href={href}
          key={href}
          style={{ "--tint": `var(--${source})` } as CSSProperties}
          title={name}
        >
          <div className="access-art" aria-hidden="true">
            <div className="stack">
              <i />
              <i />
              <i />
              <i />
              <img
                alt=""
                className="source-icon"
                src={referenceImage(href, source, undefined, "large")}
                width="104"
                height="104"
              />
            </div>
          </div>
          <div className="access-copy">
            <div className="access-name">
              <h3>{name}</h3>
              <ArrowUpRight aria-hidden="true" size={15} />
            </div>
            <p>
              <span>{caption}</span>
              {shortcut && (
                <kbd aria-hidden="true">G {shortcut.toUpperCase()}</kbd>
              )}
            </p>
            {landing && <p className="access-description">{description}</p>}
          </div>
        </a>
      ))}
    </div>
  );
}

// Reconcile removed bookmarks and changes to the site navigation. Only links
// resolved from the current index can become shortcuts.
export function resolveCards(
  order: string[],
  defaults: Shortcut[],
  saved: Shortcut[]
) {
  const available = new Map(
    [...defaults, ...saved].map((item) => [item.href, item])
  );
  const urls = new Set([...order, ...defaults.map((item) => item.href)]);
  return [...urls]
    .flatMap((url) => available.get(url) ?? [])
    .slice(0, defaults.length);
}
