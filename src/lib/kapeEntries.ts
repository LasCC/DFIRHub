export interface ScriptEntry {
  name: string;
  path: string;
  fileMask?: string;
  recursive?: boolean;
}

export interface KapeTargetEntry extends ScriptEntry {
  category: string;
  comment?: string;
}

// Astro escapes each prop name in the HTML. Large collections can repeat
// the same four keys more than a thousand times in the command island.
export type PackedScriptEntry = [
  name: string,
  path: string,
  fileMask?: string,
  recursive?: boolean,
];

export function toScriptEntry(entry: KapeTargetEntry): PackedScriptEntry {
  const { name, path, fileMask, recursive } = entry;
  return [name, path, fileMask, recursive];
}

export function unpackScriptEntry(entry: PackedScriptEntry): ScriptEntry {
  const [name, path, fileMask, recursive] = entry;
  return { name, path, fileMask, recursive };
}

export interface EntryGroup<Entry extends ScriptEntry = ScriptEntry> {
  entries: readonly Entry[];
}

export const USER_PROFILE_VARIABLE = /%user%\\?/iu;
const TRAILING_BACKSLASHES = /\\+$/u;

export function isPerUserEntry(entry: ScriptEntry): boolean {
  return USER_PROFILE_VARIABLE.test(entry.path);
}

export function stripTrailingBackslashes(value: string): string {
  return value.replace(TRAILING_BACKSLASHES, "");
}

export function pathParts(path: string, fileMask?: string) {
  const hasSeparator = path.endsWith("\\") || path.endsWith("/");
  const separator = path.includes("/") && !path.includes("\\") ? "/" : "\\";
  return {
    directory: fileMask && !hasSeparator ? path + separator : path,
    mask: fileMask || null,
  };
}

export function joinPathAndMask(path: string, fileMask?: string): string {
  const { directory, mask } = pathParts(path, fileMask);
  return directory + (mask ?? "");
}

function entryIdentity(entry: ScriptEntry): string {
  return [
    entry.path.toLowerCase(),
    (entry.fileMask ?? "").toLowerCase(),
    entry.recursive === true ? "r" : "",
  ].join("|");
}

export function collectMatchingNodes<Node>(
  roots: readonly Node[],
  childrenOf: (node: Node) => readonly Node[],
  include: (node: Node) => boolean
): Node[] {
  const matches: Node[] = [];
  const visited = new Set<Node>();
  const visit = (node: Node) => {
    if (visited.has(node)) {
      return;
    }
    visited.add(node);
    if (include(node)) {
      matches.push(node);
    }
    for (const child of childrenOf(node)) {
      visit(child);
    }
  };
  for (const root of roots) {
    visit(root);
  }
  return matches;
}

export function collectLeafTargets<Node extends EntryGroup>(
  roots: readonly Node[],
  childrenOf: (node: Node) => readonly Node[]
): Node[] {
  return collectMatchingNodes(
    roots,
    childrenOf,
    (node) => node.entries.length > 0
  );
}

export function collectUniqueEntries<Entry extends ScriptEntry>(
  groups: readonly EntryGroup<Entry>[]
): Entry[] {
  const seen = new Set<string>();
  const unique: Entry[] = [];
  for (const group of groups) {
    for (const entry of group.entries) {
      const identity = entryIdentity(entry);
      if (!seen.has(identity)) {
        seen.add(identity);
        unique.push(entry);
      }
    }
  }
  return unique;
}
