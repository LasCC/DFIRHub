import type { APIRoute, InferGetStaticPropsType } from "astro";

import { frameworkPages } from "../../../lib/families/framework";
import {
  cardPaths,
  pngResponse,
  renderFrameworkCard,
} from "../../../lib/og-card";

export const getStaticPaths = () => cardPaths(frameworkPages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderFrameworkCard(props.profile));
