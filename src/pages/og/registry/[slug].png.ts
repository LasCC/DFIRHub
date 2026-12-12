import type { APIRoute, InferGetStaticPropsType } from "astro";

import { registryPages } from "../../../lib/families/registry";
import {
  cardPaths,
  pngResponse,
  renderRegistryCard,
} from "../../../lib/og-card";

export const getStaticPaths = () => cardPaths(registryPages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderRegistryCard(props.artifact));
