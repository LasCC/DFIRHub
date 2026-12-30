import type { NavShortcut } from "@/lib/navigation";
import { artifactPath, categoryPath, filteredListPath } from "@/lib/routes";
import { createSlug } from "@/lib/slug";

// Keep the most useful shortcuts close. The parent link opens the full catalog.
const categories: Partial<Record<NavShortcut["key"], string[]>> = {
  artifacts: ["Apps", "AI tools", "Windows", "Browsers", "Antivirus"],
  linux: [
    "Web and application logs",
    "Database logs",
    "AI tools",
    "Logins and sessions",
    "Shell activity",
    "Persistence",
    "Network services",
  ],
  containers: [
    "Docker activity",
    "Files and mounts",
    "Runtime and images",
    "Podman activity",
    "Runtime logs",
  ],
  kubernetes: [
    "Control plane",
    "Workloads",
    "Node logs",
    "Accounts and access",
    "Network",
  ],
  cloud: ["Control plane", "User accounts", "Cloud storage", "Workloads"],
  "ai-framework": [
    "Persistence",
    "Registry",
    "Process",
    "Command",
    "Tool",
    "File",
    "Log",
    "Network",
  ],
  registry: ["Program execution", "User activity", "Devices", "Autoruns"],
  eventlogs: ["Security", "Sysmon", "PowerShell", "Remote access"],
};

interface Section {
  name: string;
  path: string;
}

const collections = [
  { name: "Windows essentials", path: artifactPath("basiccollection") },
  { name: "Workstation triage", path: artifactPath("kapetriage") },
  { name: "Program execution", path: artifactPath("evidenceofexecution") },
  { name: "Remote access", path: artifactPath("remoteadmin") },
];

export function librarySections(
  { key, href }: Pick<NavShortcut, "key" | "href">,
  current?: Section
) {
  const sections =
    key === "collections"
      ? collections
      : (categories[key] ?? []).map((name) => ({
          name,
          path:
            key === "artifacts"
              ? categoryPath(name)
              : filteredListPath(href, createSlug(name)),
        }));
  // An uncommon category reached from search or a detail page should still
  // be visible in the open group.
  return current && !sections.some(({ path }) => path === current.path)
    ? [...sections, current]
    : sections;
}
