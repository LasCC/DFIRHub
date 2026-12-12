import type { APIRoute } from "astro";

import { pngResponse, renderDefaultCard } from "../lib/og-card";

export const GET: APIRoute = () => pngResponse(renderDefaultCard());
