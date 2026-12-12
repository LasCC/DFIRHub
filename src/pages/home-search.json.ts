import type { APIRoute } from "astro";

import { buildHomeSearchIndex } from "../lib/homeSearch";

// The home search fetches this on first focus, so the index stays out of
// the page HTML.
export const GET: APIRoute = () => Response.json(buildHomeSearchIndex());
