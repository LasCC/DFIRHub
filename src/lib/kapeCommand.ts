import { EVIDENCE_FOLDER } from "./commandText";
import { stripTrailingBackslashes } from "./kapeEntries";

export const KAPE_EXECUTABLE = ".\\kape.exe";
export const ARTIFACT_COMMAND_DEFAULTS = {
  source: "C:",
  destination: EVIDENCE_FOLDER,
} as const;

interface ArtifactCommandOptions {
  kapeName: string;
  source?: string;
  destination?: string;
  vss?: boolean;
  vhdx?: boolean;
}

const NEEDS_QUOTES = /[\s&|<>^()]/u;

function quoteArgument(value: string): string {
  if (!value || NEEDS_QUOTES.test(value)) {
    return `"${stripTrailingBackslashes(value)}"`;
  }
  return value;
}

export function buildKapeArguments({
  kapeName,
  source = ARTIFACT_COMMAND_DEFAULTS.source,
  destination = ARTIFACT_COMMAND_DEFAULTS.destination,
  vss,
  vhdx,
}: ArtifactCommandOptions): string[] {
  return [
    "--tsource",
    quoteArgument(source.trim()),
    "--tdest",
    quoteArgument(destination.trim()),
    "--target",
    quoteArgument(kapeName),
    ...(vss ? ["--vss"] : []),
    ...(vhdx ? ["--vhdx", "evidence"] : []),
  ];
}

export function formatArtifactCommand(options: ArtifactCommandOptions): string {
  return [KAPE_EXECUTABLE, ...buildKapeArguments(options)].join(" ");
}
