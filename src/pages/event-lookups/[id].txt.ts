import type { APIRoute, InferGetStaticPropsType } from "astro";

import { eventLookupAsset } from "../../components/reference/eventLookupAsset";
import { describeEventField } from "../../lib/eventFieldGlossary";
import { getEventFields } from "../../lib/eventFields";
import { loadEventLogEvents } from "../../lib/eventlogs";

export function getStaticPaths() {
  const files = new Map<string, string>();
  for (const event of loadEventLogEvents()) {
    const lookups = new Map(
      event.maps
        .flatMap((map) => map.lookups)
        .map((lookup) => [lookup.name, lookup.values])
    );
    for (const { name } of getEventFields(event)) {
      const values =
        lookups.get(name) ??
        describeEventField(name, event.channelSlug, event.eventId)?.values;
      const asset = values && eventLookupAsset(values);
      if (asset) {
        files.set(asset.id, asset.text);
      }
    }
  }
  return [...files].map(([id, text]) => ({ params: { id }, props: { text } }));
}

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) =>
  new Response(props.text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
