import type { APIRoute, InferGetStaticPropsType } from "astro";

import { evidencePages } from "../../../lib/families/evidence";
import {
  cardPaths,
  pngResponse,
  renderEvidenceCard,
} from "../../../lib/og-card";

export const getStaticPaths = () => cardPaths(evidencePages);

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderEvidenceCard(props.artifact));
