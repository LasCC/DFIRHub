import type { APIRoute, InferGetStaticPropsType } from "astro";

import { pngResponse, renderSectionCard } from "../../../lib/og-card";
import { sectionCards, sectionSlug } from "../../../lib/ogSections";

export const getStaticPaths = () =>
  sectionCards().map((card) => ({
    params: { slug: sectionSlug(card.path) },
    props: { card },
  }));

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
  props,
}) => pngResponse(renderSectionCard(props.card));
