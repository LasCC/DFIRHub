import type { APIRoute } from "astro";

import { buildDirectory } from "../lib/dashboard";

// Keep the full search fields and ordering together, even across a deploy.
export const GET: APIRoute = () => Response.json(buildDirectory());
