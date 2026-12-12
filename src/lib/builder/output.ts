import { generateBatch, generatePowerShell, generateWsl } from "../generators";
import type { ScriptOptions, ScriptTarget } from "../generators";
import type { KapeConfig, ScriptFormat } from "./config";
import { isScriptFormat } from "./config";
import { formatKapeBatchFile, formatKapeCommand } from "./kapeCommand";

export const SCRIPT_GENERATORS = {
  batch: generateBatch,
  powershell: generatePowerShell,
  wsl: generateWsl,
} satisfies Record<
  ScriptFormat,
  (target: ScriptTarget, options: ScriptOptions) => string
>;

const KAPE_VARIABLE = /%[md]/giu;
const MACHINE_NAME_VARIABLE = "%m";

function compactTimestamp(date: Date): string {
  return date
    .toISOString()
    .replaceAll(/[-:]/gu, "")
    .replace(/\.\d{3}Z$/u, "");
}

const SCRIPT_VARIABLES: Record<
  ScriptFormat,
  { machine: string; timestamp: () => string }
> = {
  batch: {
    machine: "%COMPUTERNAME%",
    timestamp: () => compactTimestamp(new Date()),
  },
  powershell: {
    machine: "$env:COMPUTERNAME",
    timestamp: () => "$(Get-Date -Format 'yyyyMMddTHHmmss')",
  },
  wsl: { machine: "$(hostname)", timestamp: () => "$(date +%Y%m%dT%H%M%S)" },
};

function translateKapeVariables(path: string, format: ScriptFormat): string {
  const variables = SCRIPT_VARIABLES[format];
  return path.replaceAll(KAPE_VARIABLE, (variable) =>
    variable.toLowerCase() === MACHINE_NAME_VARIABLE
      ? variables.machine
      : variables.timestamp()
  );
}

export function buildOutput(
  config: KapeConfig,
  scriptTarget: ScriptTarget
): string {
  const { format } = config;
  if (!isScriptFormat(format)) {
    if (config.targets.length === 0 && config.modules.length === 0) {
      return "";
    }
    return format === "kape"
      ? formatKapeCommand(config)
      : formatKapeBatchFile(config);
  }
  if (scriptTarget.entries.length === 0) {
    return "";
  }
  return SCRIPT_GENERATORS[format](scriptTarget, {
    caseId: config.caseId,
    chainOfCustody: true,
    destination: translateKapeVariables(config.tdest, format),
    examiner: config.examiner,
    source: config.tsource,
  });
}
