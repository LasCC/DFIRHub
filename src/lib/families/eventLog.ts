import { getEventLogInsight, isThinEventLogEvent } from "../eventLogInsights";
import {
  EVTX_REPO,
  getEventLogEventsById,
  loadEventLogEvents,
  MAPS_RELATIVE_DIR,
} from "../eventlogs";
import { sourceDates } from "../gitDates";
import { eventLogOgImagePath, eventLogPath } from "../routes";

export function eventLogPages() {
  const dates = sourceDates(
    EVTX_REPO,
    MAPS_RELATIVE_DIR,
    "src/lib/eventLogInsights.ts"
  );
  return loadEventLogEvents().map((event) => {
    const { slug, channelSlug, eventId, title, channelLabel } = event;
    const insight = getEventLogInsight(slug);
    const page = {
      dates: dates(Boolean(insight)),
      imagePath: eventLogOgImagePath(slug),
      link: insight && {
        name: `Event ID ${eventId}: ${title} (${channelLabel})`,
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
