import { collectionScopes } from "../../lib/collectionScopes";
import { getCollectionMembers, referenceName } from "../../lib/kapefiles";
import type { KapeTarget } from "../../lib/kapefiles";
import { targetRow } from "./targetRow";

export function collectionRow(target: KapeTarget) {
  const [topic, examples] = collectionScopes[target.slug] ?? [
    target.name,
    target.description,
  ];
  const search = [
    target.kapeName,
    topic,
    examples,
    ...target.referencedTargets.map(referenceName),
    ...getCollectionMembers(target).map(({ name }) => name),
  ]
    .join(" ")
    .toLowerCase();
  return { ...targetRow(target), topic, examples, search };
}
