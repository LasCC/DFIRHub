import {
  generateBatch,
  generatePowerShell,
  generateWsl,
} from "../../lib/generators";
import type { PackedScriptEntry } from "../../lib/kapeEntries";

export interface CommandTarget {
  name: string;
  entries: PackedScriptEntry[];
}

export const commandFormats = [
  {
    id: "powershell",
    label: "PowerShell",
    language: "powershell",
    filename: "collect.ps1",
    generate: generatePowerShell,
  },
  {
    id: "batch",
    label: "Batch",
    language: "batch",
    filename: "collect.bat",
    generate: generateBatch,
  },
  {
    id: "wsl",
    label: "WSL",
    language: "bash",
    filename: "collect.sh",
    generate: generateWsl,
  },
] as const;
