# Development

Follow the [local setup](../README.md#run-locally) first. Use `bun run build:fast` followed by `bun run preview` to test search. [Pagefind](https://pagefind.app) indexes the HTML after [Astro](https://astro.build) builds the site.

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the development server. |
| `bun run build` | Build `dist/`, including the social previews rendered with [Satori](https://github.com/vercel/satori). |
| `bun run build:fast` | Skip per-page social previews. |
| `bun run preview` | Serve the last build locally. |
| `bun run test` | Run the tests. |
| `bun x tsc --noEmit` | Check TypeScript files. |
| `bun run check` | Check lint and formatting. |
| `bun run fix` | Apply automatic lint and formatting fixes. |
| `bun run sigma:index` | Refresh the SigmaHQ rule index and validation data. |

See [package.json](../package.json) for the full list of scripts. The site uses React and [Tailwind CSS](https://tailwindcss.com). The Sigma converter runs Python in a browser worker with [Pyodide](https://pyodide.org).

## Data updates

Both GitHub Actions workflows commit changes and trigger a [Netlify](https://netlify.com) build only when the data changes.

- [KapeFiles, RECmd and evtx](../.github/workflows/update-kapefiles.yml): update the Git submodules on Mondays at 00:00 UTC.
- [Sigma rules](../.github/workflows/update-sigma-rules.yml): rebuild the index from the latest compatible SigmaHQ release on the first of each month at 02:00 UTC.

To run these workflows on a fork, create a build hook in Netlify and store its URL in the GitHub repository secret `NETLIFY_BUILD_HOOK`. You can start either workflow manually with `workflow_dispatch`.
