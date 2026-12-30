import type { APIRoute } from "astro";

import { frameworks } from "../../lib/frameworks";

export const GET: APIRoute = () =>
  Response.json(
    frameworks.flatMap(({ name, repo, revision, href, findings }) =>
      findings
        .filter((f) => f.scope === "Target")
        .map((f) => ({
          framework: name,
          repo,
          revision,
          href: href + "?scope=target#" + f.id,
          ...f,
        }))
    )
  );
