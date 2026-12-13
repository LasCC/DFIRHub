import { getEventLogInsight, isThinEventLogEvent } from "../eventLogInsights";
import {
  EVTX_REPO,
  getEventLogEventsById,
  loadEventLogEvents,
  MAPS_RELATIVE_DIR,
} from "../eventlogs";
import { fileDates, pageModified } from "../gitDates";
import { buildEventLogTitle } from "../referenceSeo";
import { eventLogOgImagePath, eventLogPath } from "../routes";

export function eventLogPages() {
  const dates = fileDates(EVTX_REPO, MAPS_RELATIVE_DIR);
  return loadEventLogEvents().map((event) => {
    const { slug, channelSlug, eventId, title } = event;
    const insight = getEventLogInsight(slug);
    const page = {
      modified: pageModified(
        [
          "src/pages/eventlogs/[channel]/[id].astro",
          "src/lib/eventFieldGlossary.ts",
          ...(insight ? ["src/lib/eventLogInsights.ts"] : []),
        ],
        event.maps.map((map) =>
          dates.get(`${MAPS_RELATIVE_DIR}/${map.fileName}`)
        )
      ),
      imagePath: eventLogOgImagePath(slug),
      link: insight && {
        name: buildEventLogTitle(event),
        description: insight.answer || title,
      },
      noindex: isThinEventLogEvent(event),
      path: eventLogPath(slug),
    };
    return {
      params: { channel: channelSlug, id: String(eventId) },
      props: { event, page },
    };
  });
}

function eventIdRoutes() {
  const shared = [];
  const redirects: [string, string][] = [];
  for (const [id, events] of getEventLogEventsById()) {
    if (events.length === 1) {
      redirects.push([eventLogPath(String(id)), eventLogPath(events[0].slug)]);
    } else {
      shared.push([id, events] as const);
    }
  }
  return { redirects, shared };
}

export const getSharedEventLogIds = () => eventIdRoutes().shared;
export const getEventLogRedirects = () => eventIdRoutes().redirects;
