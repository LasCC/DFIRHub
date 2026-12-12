import type { APIRoute } from "astro";

import { pngResponse, renderConverterCard } from "../lib/og-card";

export const GET: APIRoute = () => pngResponse(renderConverterCard());
