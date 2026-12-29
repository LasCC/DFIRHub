import { referenceQuery } from "../../lib/referenceQuery";

const EVENT_ID = /^\d+$/u;

interface Entry {
  category?: string;
  eventId?: string;
  name: string;
  search: string;
  slug?: string;
}

// Keep the publisher's order within each tier. An exact ID must win over
// prefix matches in other logs, even if those channels appear earlier.
export function catalogMatches<T extends Entry>(
  entries: T[],
  query: string,
  category?: string,
  scenario?: { slugs: string[] }
): T[] {
  const { needle, terms, eventId } = referenceQuery(query);
  const id = eventId ?? terms.find((term) => EVENT_ID.test(term));
  const exact: T[] = [];
  const prefixes: T[] = [];
  const phrases: T[] = [];
  const matches: T[] = [];

  for (const entry of entries) {
    if (category && entry.category !== category) {
      continue;
    }
    if (eventId && entry.eventId !== eventId) {
      continue;
    }
    if (!needle) {
      if (!scenario || scenario.slugs.includes(entry.slug ?? "")) {
        matches.push(entry);
      }
    } else if (id && entry.eventId !== undefined) {
      if (!terms.every((term) => term === id || entry.search.includes(term))) {
        continue;
      }
      if (entry.eventId === id) {
        exact.push(entry);
      } else if (entry.eventId.startsWith(id)) {
        prefixes.push(entry);
      }
    } else if (entry.name === needle) {
      exact.push(entry);
    } else if (entry.name.startsWith(needle)) {
      prefixes.push(entry);
    } else if (terms.length > 1 && entry.search.includes(needle)) {
      phrases.push(entry);
    } else if (terms.every((term) => entry.search.includes(term))) {
      matches.push(entry);
    }
  }
  return [...exact, ...prefixes, ...phrases, ...matches];
}
