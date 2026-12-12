import {
  collectLeafTargets,
  collectMatchingNodes,
  collectUniqueEntries,
  isPerUserEntry,
} from "../kapeEntries";
import type { ScriptEntry } from "../kapeEntries";
import { isLockedOnLiveSystem } from "../lockedFiles";
import type { BuilderModule, BuilderTarget, KapeConfig } from "./config";
import { SCENARIO_PRESETS } from "./presets";

export type BuilderState = Omit<KapeConfig, "targets"> & {
  targetSlugs: string[];
};

export interface CollectionSummary {
  leafTargets: number;
  paths: number;
  lockedPaths: number;
  perUserPaths: number;
}

export interface TargetRow {
  target: BuilderTarget;
  leaves: BuilderTarget[];
  entries: ScriptEntry[];
  summary: CollectionSummary;
}

function lookupAll<Node>(
  keys: readonly string[],
  index: ReadonlyMap<string, Node>
): Node[] {
  return keys
    .map((key) => index.get(key))
    .filter((node): node is Node => node !== undefined);
}

function summarize(leaves: BuilderTarget[]) {
  const entries = collectUniqueEntries(leaves);
  return {
    entries,
    summary: {
      leafTargets: leaves.length,
      lockedPaths: entries.filter(isLockedOnLiveSystem).length,
      paths: entries.length,
      perUserPaths: entries.filter(isPerUserEntry).length,
    },
  };
}

function resolveCollection(
  roots: BuilderTarget[],
  resolveRow: (target: BuilderTarget) => TargetRow
) {
  const rows = roots.map(resolveRow);
  const { entries, summary } =
    rows.length === 1
      ? rows[0]
      : summarize([...new Set(rows.flatMap((row) => row.leaves))]);
  return {
    rows,
    summary,
    kapeNames: [...new Set(roots.map((target) => target.kapeName))],
    scriptTarget: {
      entries,
      name: roots.map((target) => target.name).join(", "),
    },
  };
}

export function createCatalog(
  targets: BuilderTarget[],
  modules: BuilderModule[]
) {
  const bySlug = new Map(targets.map((target) => [target.slug, target]));
  const byName = new Map<string, BuilderTarget>();
  for (const target of targets) {
    const key = target.kapeName.toLowerCase();
    if (!byName.has(key)) {
      byName.set(key, target);
    }
  }
  const moduleIndex = new Map(
    modules.map((module) => [module.name.toLowerCase(), module])
  );
  const findModules = (names: string[]) =>
    lookupAll(
      names.map((name) => name.toLowerCase()),
      moduleIndex
    );
  const rows = new Map<BuilderTarget, TargetRow>();
  const resolveRow = (target: BuilderTarget) => {
    const cached = rows.get(target);
    if (cached) {
      return cached;
    }
    const leaves = collectLeafTargets([target], (node) =>
      lookupAll(node.childSlugs, bySlug)
    );
    const row = {
      target,
      leaves,
      ...summarize(leaves),
    };
    rows.set(target, row);
    return row;
  };

  return {
    presets: SCENARIO_PRESETS.map(
      ({ targets: names, modules: processors, ...preset }) => ({
        ...preset,
        targetSlugs: lookupAll(
          names.map((name) => name.toLowerCase()),
          byName
        ).map((target) => target.slug),
        modules: findModules(processors).map((module) => module.name),
      })
    ),
    restore({
      targets: slugs,
      modules: names,
      ...options
    }: KapeConfig): BuilderState {
      return {
        ...options,
        targetSlugs: slugs.filter((slug) => bySlug.has(slug)),
        modules: findModules(names).map((module) => module.name),
      };
    },
    collection(slugs: string[]) {
      return resolveCollection(lookupAll(slugs, bySlug), resolveRow);
    },
    processing(names: string[]) {
      const leafModules = collectMatchingNodes(
        findModules(names),
        (module) => findModules(module.referencedModules),
        (module) => !module.isCompound
      );
      const exportFormats = [
        ...new Set(leafModules.flatMap((module) => module.exportFormats)),
      ].toSorted();
      return { leafModules, exportFormats };
    },
  };
}

export type ResolvedPreset = ReturnType<
  typeof createCatalog
>["presets"][number];

function sameMembers(left: string[], right: string[]): boolean {
  if (left.length !== right.length) {
    return false;
  }
  const rightSet = new Set(right.map((value) => value.toLowerCase()));
  return left.every((value) => rightSet.has(value.toLowerCase()));
}

export function matchesPreset(
  preset: ResolvedPreset,
  state: BuilderState
): boolean {
  return (
    sameMembers(preset.targetSlugs, state.targetSlugs) &&
    sameMembers(preset.modules, state.modules)
  );
}
