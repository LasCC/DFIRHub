import type { KapeTarget } from "../../lib/kapefiles";

export function targetRow(target: KapeTarget) {
  const { name, slug, description, category, isCompound } = target;
  const paths = target.entries.length;
  const references = target.referencedTargets.length;
  const count = isCompound
    ? `${references} ${references === 1 ? "target" : "targets"}`
    : `${paths} ${paths === 1 ? "path" : "paths"}`;
  return { name, slug, description, category, count };
}

export type TargetRowData = ReturnType<typeof targetRow>;
