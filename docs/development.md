# Development

Follow the [local setup](../README.md#run-locally) first. Use `bun run build:fast` followed by `bun run preview` to test search. [Pagefind](https://pagefind.app) indexes the HTML after [Astro](https://astro.build) builds the site.

| Command               | Purpose                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `bun run dev`         | Start the development server.                                                                          |
| `bun run build`       | Build `dist/`, including the social previews rendered with [Satori](https://github.com/vercel/satori). |
| `bun run build:fast`  | Skip per-page social previews.                                                                         |
| `bun run preview`     | Serve the last build locally.                                                                          |
| `bun run test`        | Run the tests.                                                                                         |
| `bun x tsc --noEmit`  | Check TypeScript files.                                                                                |
| `bun run check`       | Check lint and formatting.                                                                             |
| `bun run fix`         | Apply automatic lint and formatting fixes.                                                             |
| `bun run sigma:index` | Refresh the SigmaHQ rule index and validation data.                                                    |

See [package.json](../package.json) for the full list of scripts. The site uses React and [Tailwind CSS](https://tailwindcss.com). The Sigma converter runs Python in a browser worker with [Pyodide](https://pyodide.org).

## Social previews

[The card renderer](../src/lib/og-card.tsx) combines the page name and a [short caption](../src/lib/ogCaptions.ts) with a 670 × 630 illustration from [src/assets/og](../src/assets/og). Keep the artwork free of text. The renderer measures each line in the site's fonts and uses the same caption as the image alt text.

Check `dist/og-image.png` and `dist/og-converter.png` after a fast build. A full build also creates the artifact, collection, Registry and event images in `dist/og/`.

## Analytics

[PostHog Web Analytics](https://posthog.com/docs/web-analytics) reports traffic, sources, engagement and Web Vitals. Only `https://dfirhub.com` loads the [slim client](../src/lib/posthog.ts). The client bundles the recorder and Web Vitals observers. Netlify routes `/ingest/array/*` and `/ingest/static/*` to the EU assets host and other `/ingest/*` requests to EU ingestion. Keep pageviews on pathname changes so filtering a catalog does not count as another visit.

The production replay trigger matches `^https://dfirhub\.com/.*$`. Set sampling in PostHog. Console logs, canvas and network capture are off. Network timings can expose shared rule links.

[Action events](../src/lib/analytics.ts) measure outcomes. Filter `converter_convert` by `trigger` (initial, automatic or manual) and `outcome` (success, partial or failure). Use `converter_query_copied` to count copied results. `search_query` records counts and the search surface; `search_result_selected` records the destination path.

Keep search input and clipboard contents out of events. Use `ph-no-capture` on new panels that render user data. The converter is an exception: replay shows fields marked `data-converter-field`, and partial or failed conversions include the submitted rule and options in `conversion_input`.

## Data updates

[Dependabot](../.github/dependabot.yml) checks KapeFiles, RECmd and evtx on Mondays at 00:00 UTC. It groups submodule updates in one pull request. After review and merge into `master`, the [build workflow](../.github/workflows/update-kapefiles.yml) asks Netlify to build the committed revisions.

To check for updates manually, go to **Insights → Dependency graph → Dependabot** on GitHub. Select **Recent update jobs** for `.gitmodules`, then **Check for updates**.

The [Sigma rules workflow](../.github/workflows/update-sigma-rules.yml) rebuilds the index from the latest compatible SigmaHQ release on the first of each month at 02:00 UTC. You can also start it with `workflow_dispatch`.

To trigger builds on a fork, create a [Netlify](https://netlify.com) build hook for `master` and store its URL in the GitHub repository secret `NETLIFY_BUILD_HOOK`.
