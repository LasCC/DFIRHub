import type { APIRoute } from "astro";

import { targetHunts } from "../../lib/frameworks";

export const GET: APIRoute = () => Response.json(targetHunts);
