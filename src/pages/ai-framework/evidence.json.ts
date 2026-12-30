import type { APIRoute } from "astro";

import { frameworks } from "../../lib/frameworks";

export const GET: APIRoute = () =>
  Response.json(
    frameworks.map(({ sourceFile: _sourceFile, ...profile }) => profile)
  );
