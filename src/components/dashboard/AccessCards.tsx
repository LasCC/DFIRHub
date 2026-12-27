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
      "Find file paths and PowerShell queries for Windows and installed apps",
    ],
    registry: [
      `${registryCount} entries`,
      "Look up Registry keys and decode their values",
    ],
    eventlogs: [
      `${eventLogCount} events`,
      "Look up Windows event IDs and fields",
    ],
    linux: [
      `${linuxCount} artifacts`,
      "Trace logins, processes and file activity",
    ],
    containers: [
      `${containerCount} artifacts`,
      "Check Docker events, mounts and file changes",
    ],
    kubernetes: [
      `${kubernetesCount} artifacts`,
      "Follow API requests and pod restarts",
    ],
    cloud: [
      `${cloudCount} artifacts`,
      "Trace sign-ins and data access across AWS, Azure, Google Cloud and more",
    ],
    collections: [
      `${collectionCount} collections`,
      "Find files to collect for each investigation",
    ],
    converter: [
      `${sigmaRuleCount.toLocaleString("en-US")} Sigma rules`,
      "Convert rules to Splunk, KQL or Elastic queries in your browser",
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
          <div className="access-art grain-light" aria-hidden="true">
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
