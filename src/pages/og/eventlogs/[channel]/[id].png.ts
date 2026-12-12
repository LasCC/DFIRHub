import type { APIRoute, InferGetStaticPropsType } from "astro";

import { eventLogPages } from "../../../../lib/families/eventLog";
import {
  cardPaths,
  pngResponse,
  renderEventLogCard,
} from "../../../../lib/og-card";

export const getStaticPaths = () => cardPaths(eventLogPages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderEventLogCard(props.event));
