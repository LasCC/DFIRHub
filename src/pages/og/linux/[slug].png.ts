import type { APIRoute, InferGetStaticPropsType } from "astro";

import { linuxPages } from "../../../lib/families/linux";
import { cardPaths, pngResponse, renderLinuxCard } from "../../../lib/og-card";

export const getStaticPaths = () => cardPaths(linuxPages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderLinuxCard(props.artifact));
