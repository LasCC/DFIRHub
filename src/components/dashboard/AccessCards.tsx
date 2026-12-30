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
  description?: string;
  activity?: string;
}

export function sourceCards(
  {
    totalTargets,
    registryCount,
    eventLogCount,
    linuxCount,
    containerCount,
    kubernetesCount,
    cloudCount,
    aiFrameworkCount,
    targetHuntCount,
    collectionCount,
    sigmaRuleCount,
  }: ReturnType<typeof getSiteCounts>,
  items = NAV_ITEMS
): Shortcut[] {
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
      "Trace logins, web requests and process activity",
    ],
    containers: [
      `${containerCount} artifacts`,
      "Check Docker and Podman events, mounts and networks",
    ],
    kubernetes: [
      `${kubernetesCount} artifacts`,
      "Follow API requests, access changes and pod restarts",
    ],
    cloud: [
      `${cloudCount} artifacts`,
      "Trace sign-ins and data access across AWS, Azure, Google Cloud and more",
    ],
    "ai-framework": [
      `${aiFrameworkCount} frameworks, ${targetHuntCount} target hunts`,
      "Search client logs and files for commands, paths and requests found in framework source code",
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
  return items.flatMap(({ key, label, href }) => {
    if (key === "home" || key === "dashboard") {
      return [];
    }
    const [caption, description] = captions[key];
    return [
      {
        source: key,
        name: key === "converter" ? "Sigma converter" : label,
        href,
        caption,
        description,
      },
    ];
  });
}

export function AccessCards({ cards }: { cards: Shortcut[] }) {
  return (
    <div className="access-cards landing-cards">
      {cards.map(({ source, name, href, caption, description }) => (
        <a
          className="access-card"
          data-source={source}
          href={href}
          key={href}
          style={{ "--tint": `var(--${source})` } as CSSProperties}
          aria-label={name}
          aria-describedby={`card-${source}`}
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
            </p>
            <p id={`card-${source}`} className="access-description">
              {description}
            </p>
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
  saved: Shortcut[],
  slots = defaults.length
) {
  const available = new Map(
    [...defaults, ...saved].map((item) => [item.href, item])
  );
  const urls = new Set([...order, ...defaults.map((item) => item.href)]);
  return [...urls].flatMap((url) => available.get(url) ?? []).slice(0, slots);
}
