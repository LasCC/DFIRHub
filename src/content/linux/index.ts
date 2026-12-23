import { accounts } from "./accounts";
import { execution } from "./execution";
import { files } from "./files";
import { network } from "./network";
import { persistence } from "./persistence";
import { sessions } from "./sessions";
import { shell } from "./shell";
import { software } from "./software";
import type { LinuxArtifact } from "./types";

export type { LinuxArtifact };

// The catalog preserves this order when grouping records by topic.
export const linuxArtifacts = [
  ...sessions,
  ...execution,
  ...accounts,
  ...persistence,
  ...shell,
  ...software,
  ...network,
  ...files,
];

export function linuxKeywords(artifact: LinuxArtifact) {
  return [
    artifact.category,
    artifact.format,
    ...artifact.paths.map(([path]) => path),
    ...artifact.fields.map(([field]) => field),
  ].join(" ");
}
