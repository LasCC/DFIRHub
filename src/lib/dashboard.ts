import { referenceIndex } from "./referenceIndex";
import type { Reference } from "./referenceIndex";
import { artifactPath, eventLogPath, linuxPath, registryPath } from "./routes";

export type { Reference } from "./referenceIndex";

// Start with useful examples from each source. The rest of the
// directory stays alphabetical and follows the project data automatically.
const featured = [
  artifactPath("prefetch"),
  registryPath("userassist"),
  eventLogPath("security/4624"),
  linuxPath("ssh-logins"),
  "/containers/docker-events",
  "/kubernetes/pod-status",
  "/cloud/aws-cloudtrail",
  "/ai-framework/artex",
  artifactPath("amcache"),
  artifactPath("kapetriage"),
  eventLogPath("security/4688"),
  artifactPath("jumplists"),
  registryPath("usbstor"),
  artifactPath("srum"),
  artifactPath("chrome"),
  eventLogPath("system/7045"),
  registryPath("recentdocs"),
];
const priorities = new Map(featured.map((url, index) => [url, index]));
const priority = (row: Reference) => priorities.get(row.url) ?? featured.length;

const directory = referenceIndex.toSorted(
  ({ reference: a }, { reference: b }) =>
    priority(a) - priority(b) || a.name.localeCompare(b.name, "en")
);

export function buildDirectory(): Reference[] {
  return directory.map(({ reference, memberNames }) => ({
    ...reference,
    location: memberNames ?? reference.location,
  }));
}
