import { accounts } from "./accounts";
import { execution } from "./execution";
import { persistence } from "./persistence";
import { sessions } from "./sessions";
import type { LinuxArtifact } from "./types";

export type { LinuxArtifact };

// The catalog order follows the four common investigation questions.
export const linuxArtifacts = [
  ...sessions,
  ...execution,
  ...accounts,
  ...persistence,
];

export function linuxKeywords(artifact: LinuxArtifact) {
  return [
    artifact.category,
    artifact.format,
    ...artifact.paths.map(([path]) => path),
    ...artifact.fields.map(([field]) => field),
  ].join(" ");
}
