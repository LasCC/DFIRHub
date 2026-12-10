# DFIRHub

DFIRHub is a reference for Windows forensic artifacts, registry keys and event IDs. It shows where the evidence lives, what it proves, and how to read or collect it. It lists the KAPE targets from Eric Zimmerman's KapeFiles repository with the command to run, and it converts Sigma rules into queries for your SIEM.

![DFIRHub landing page](docs/screenshot.png)

## What it does

You can search artifacts by name, or start from a question on the home page, such as "Did this program run?". Each question links the files, registry keys and event IDs that answer it. Each artifact page lists the paths KAPE collects, adds notes, and links to CyberChef recipes for the data inside. A side panel builds the collection command for KAPE, PowerShell, Batch, or WSL.

Collections group related artifacts. The KAPE command builder starts from an incident scenario, combines targets and modules, and exports a KAPE command, a `_kape.cli` batch file or a fallback script; its URL keeps every choice except secrets. Short links open an artifact directly: `/prefetch` works for popular ones, and `/a/<slug>` works for every artifact.

The registry section lists Windows registry artifacts from the `DFIRBatch.reb` batch file in Eric Zimmerman's RECmd repository. Each page says what the artifact tells an analyst, how attackers show up in it, what to check in each value, and its limits. It gives the live key path and the hive file, `reg query` and PowerShell commands for a live system or a collected hive, and the Regedit path. The RECmd batch entries and the RECmd and KAPE commands are in a collapsed panel, with the reference links from the batch file.

The event log section lists Windows event IDs from the EvtxECmd maps in Eric Zimmerman's evtx repository. Each page, at `/eventlogs/<channel>/<id>`, says what the event proves and how attackers show up in it, explains each field, shows a sample event, and gives PowerShell, `wevtutil` and Event Viewer queries to find it. The EvtxECmd map, the reference links and the EvtxECmd or KAPE command are in a collapsed panel. When several logs use the same ID, `/eventlogs/<id>` lists them; otherwise it redirects to the only one.

The converter turns a Sigma rule into one of 12 backends, including Splunk, Elastic, KQL, CrowdStrike, and Cortex XDR. It runs pySigma in the browser through Pyodide. You can also search the SigmaHQ repository and import a rule from the results.

The site is dark by default. The header switch also offers a light theme and an auto setting that follows your browser. Every artifact page has its own social preview image, rendered at build time.

## Getting started

You need Node 24 and Bun 1.4. The KapeFiles, RECmd and evtx data are git submodules, so initialize them after you clone.

```bash
git clone https://github.com/LasCC/DFIRHub.git
cd DFIRHub
git submodule update --init --recursive
bun install
bun run dev
```

Open `http://localhost:4321`.

## Commands

| Command               | Description                                                                         |
| --------------------- | ----------------------------------------------------------------------------------- |
| `bun run dev`         | Start the development server                                                        |
| `bun run build`       | Build the site. It also renders a social image per artifact, about 90 seconds total |
| `bun run preview`     | Serve the production build locally                                                  |
| `bun run test`        | Run the tests                                                                       |
| `bun astro check`     | Type check the project                                                              |
| `bun run check`       | Lint and check formatting with Ultracite                                            |
| `bun run fix`         | Fix lint and formatting problems                                                    |
| `bun run sigma:index` | Rebuild the Sigma rules index from SigmaHQ                                          |

## Deployment

The site deploys to Netlify. Two GitHub Actions workflows keep the data current. Both need a `NETLIFY_BUILD_HOOK` secret, which you create under Build hooks in Netlify and add to the repository secrets in GitHub.

| Workflow                 | Schedule                 | What it does                                                                            |
| ------------------------ | ------------------------ | --------------------------------------------------------------------------------------- |
| `update-kapefiles.yml`   | Weekly (Mon 00:00 UTC)   | Updates the KapeFiles, RECmd and evtx submodules and triggers a Netlify rebuild         |
| `update-sigma-rules.yml` | Monthly (1st, 02:00 UTC) | Rebuilds the Sigma rules index from the SigmaHQ API, commits it, and triggers a rebuild |

You can also start either workflow by hand with `workflow_dispatch`.

## Keyboard shortcuts

| Shortcut       | Action                             |
| -------------- | ---------------------------------- |
| `/` or `Cmd+K` | Open search                        |
| `Cmd+Shift+K`  | Open Sigma search (converter page) |
| `g h`          | Go to home                         |
| `g a`          | Go to artifacts                    |
| `g c`          | Go to collections                  |
| `g r`          | Go to registry artifacts           |
| `g e`          | Go to event logs                   |
| `g b`          | Go to builder                      |
| `g s`          | Go to converter                    |
| `j` / `k`      | Move down / up in a list           |
| `?`            | Show all shortcuts                 |

## Built with

[Astro](https://astro.build) and React, [Tailwind CSS](https://tailwindcss.com), [Pagefind](https://pagefind.app), [Pyodide](https://pyodide.org), [Satori](https://github.com/vercel/satori) for the social images, and [Netlify](https://netlify.com).

## License

[MIT](LICENSE)

## Acknowledgments

- [Eric Zimmerman](https://github.com/EricZimmerman) wrote KAPE and [RECmd](https://github.com/EricZimmerman/RECmd), and maintains KapeFiles.
- [Andrew Rathbun and the DFIRBatch contributors](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.md) maintain [`DFIRBatch.reb`](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.reb), the source of the registry section: its key paths, value names, comments and reference links ([MIT](https://github.com/EricZimmerman/RECmd/blob/master/LICENSE)). Each registry page links back to the batch file and to the references it cites.
- [Eric Zimmerman and the evtx contributors](https://github.com/EricZimmerman/evtx/graphs/contributors) maintain the [EvtxECmd maps](https://github.com/EricZimmerman/evtx/tree/master/evtx/Maps), the source of the event log section: descriptions, field mappings, lookups, sample events and reference links ([MIT](https://github.com/EricZimmerman/evtx/blob/master/LICENSE)). Each event page links back to its map file.
- [SigmaHQ](https://github.com/SigmaHQ/sigma) maintains the Sigma detection rules.
- [pySigma](https://github.com/SigmaHQ/pySigma) is the conversion engine.
