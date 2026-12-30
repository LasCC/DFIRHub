import { frameworks } from "./frameworks";

function finding(slug: string, id: string) {
  const profile = frameworks.find((item) => item.slug === slug);
  if (!profile?.findings.some((item) => item.id === id)) {
    throw new Error(`Unknown framework finding: ${slug}#${id}`);
  }
  return { slug, name: profile.name, href: `${profile.href}#${id}` };
}

// Each pair compares the same type of evidence on both detail pages.
const comparisons = [
  [
    "User-Agent headers",
    finding("artex", "optional-assessment-label-in-web-requests"),
    finding("hexstrike-ai", "hexstrike-http-client-in-web-requests"),
  ],
  [
    "systemd user services",
    finding("cai", "continuous-ops-systemd-user-unit"),
    finding("decepticon", "linux-user-service-for-the-container-supervisor"),
  ],
  [
    "SQLite run records",
    finding("cairn", "project-assignments-and-reported-results-in-sqlite"),
    finding("pentestgpt", "sqlite-observations-and-recorded-commands"),
  ],
  [
    "controller task records",
    finding("cobalt-strike", "command-submission-receipts-and-task-ids"),
    finding(
      "cyberstrikeai",
      "controller-tasks-linked-to-a-client-and-conversation"
    ),
  ],
  [
    "Docker worker labels",
    finding("decepticon", "workload-labels-and-compose-process"),
    finding("shannon", "docker-worker-labels-and-target-url"),
  ],
  [
    "requests for missing paths",
    finding("openhack", "three-ph4-requests-before-the-crawl"),
    finding("pentest-swarm", "same-token-in-two-api-discovery-requests"),
  ],
  [
    "Docker mounts",
    finding("pentagi", "flow-containers-and-their-work-volumes"),
    finding("strix", "sandbox-container-and-exposed-host-directories"),
  ],
  [
    "tokens repeated across requests",
    finding("pentest-swarm", "browser-verification-token-in-two-requests"),
    finding("redamon", "cache-canary-and-repeated-request-key"),
  ],
] as const;

export function relatedFrameworkLinks(slug: string) {
  const links: [string, string][] = [];
  for (const [topic, left, right] of comparisons) {
    if (slug === left.slug || slug === right.slug) {
      const peer = slug === left.slug ? right : left;
      links.push([peer.href, `Compare ${topic} in ${peer.name}`]);
    }
  }
  return links;
}
