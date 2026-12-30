// The same project IDs drive the catalog, search and saved references.
export const frameworkTints = new Map([
  ["artex", "#8863ff"],
  ["cai", "#518bfc"],
  ["cairn", "#7d98b6"],
  ["cobalt-strike", "#34baa1"],
  ["cyberstrikeai", "#9955ed"],
  ["decepticon", "#8d94c1"],
  ["hermes-agent", "#e7b26e"],
  ["hexstrike-ai", "#dd5068"],
  ["openhack", "#38b995"],
  ["pentagi", "#7399ff"],
  ["pentest-swarm", "#ffba32"],
  ["pentestgpt", "#399aff"],
  ["redamon", "#ed5d38"],
  ["shannon", "#74bca9"],
  ["strix", "#917ddd"],
]);

export const evidenceTypes = [
  "Persistence",
  "Registry",
  "Process",
  "Command",
  "Tool",
  "File",
  "Log",
  "Network",
] as const;
const icons = {
  Persistence: "/categories/autoruns.svg",
  Registry: "/sources/registry.svg",
  Process: "/categories/program-execution.svg",
  Command: "/sources/terminal.svg",
  Tool: "/categories/apps.svg",
  File: "/sources/document.svg",
  Log: "/categories/logs.svg",
  Network: "/categories/network.svg",
} satisfies Record<(typeof evidenceTypes)[number], string>;
export function evidenceIcon(kind: (typeof evidenceTypes)[number]) {
  return icons[kind];
}
