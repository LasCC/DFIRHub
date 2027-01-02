import { collectionScopes } from "../../lib/collectionScopes";
import {
  getCollectionMembers,
  getCompoundTargets,
  referenceName,
} from "../../lib/kapefiles";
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
  return {
    ...targetRow(target),
    topic,
    examples,
    search,
    targetCount: target.referencedTargets.length,
  };
}

const highlights = [
  "basiccollection",
  "kapetriage",
  "sans_triage",
  "evidenceofexecution",
  "remoteadmin",
  "aicodingagents",
];
const collections = getCompoundTargets().map(collectionRow);
const bySlug = new Map(collections.map((target) => [target.slug, target]));
export const collectionRows = [
  ...highlights.flatMap((slug) => bySlug.get(slug) ?? []),
  ...collections
    .filter(({ slug }) => !highlights.includes(slug))
    .toSorted((a, b) => a.topic.localeCompare(b.topic)),
];
