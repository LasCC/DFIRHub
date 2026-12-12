import type { APIRoute, InferGetStaticPropsType } from "astro";

import { artifactPages } from "../../lib/families/kape";
import { cardPaths, pngResponse, renderArtifactCard } from "../../lib/og-card";

export const getStaticPaths = () => cardPaths(artifactPages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderArtifactCard(props.target));
