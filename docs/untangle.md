# DFIRHub refactor decisions

Baseline: `1932b0f`. Line numbers refer to that revision. Scope: structural changes. Preserve public URLs, generated content, stored settings and command formats. Tests and comment cleanup are out of scope.

## Publishing

- Generate detail routes, social cards, sitemap metadata and `llms.txt` links from the same content records.
  - `src/pages/{artifact,registry}/[slug].astro:38–58` and `eventlogs/[channel]/[id].astro:45–59` enumerate content separately from `src/pages/og/**:6–22`. All three image routes check the same environment variable and cast props.
  - `src/pages/llms.txt.ts:55–91` reconstructs URLs, eligibility and titles. Selection differs intentionally: curated targets and events, indexable registry pages.
  - `src/integrations/sitemapRefinements.ts:7–97` assumes flat filenames, meta tag order and compact JSON-LD. It reads every page again, ignores read errors and edits XML. Use the sitemap serializer with the same noindex and date data as the pages.
  - `src/lib/eventlogs.ts:538–565` and `src/pages/eventlogs/[id].astro:16` split one decision: one channel gives a redirect, several require a chooser.
  - `astro.config.mjs:4,36`, `src/lib/seo.ts:13`, `src/lib/og-card.ts:21` duplicate the canonical host or use the entire SEO module for constants.
- Share structured data and description fitting. Give source loaders responsibility for dates.
  - Detail pages repeat TechArticle, publisher, author, date and URL formatting. Category, registry, event index and chooser repeat ItemList. `src/pages/{builder,converter}.astro` duplicate the tool layout and SoftwareApplication schema.
  - `src/lib/seo.ts:185–283,357–401` independently selects, clips and pads descriptions. Keep different title candidates, keyword lists, fallback summaries and length limits.
  - `src/lib/seo.ts:299–355`, `gitDates.ts:10–39`, `registry.ts:90–109`, `eventlogs.ts:148–167` repeat Git calls, path construction, caches and date types. `eventLogInsights.ts:967` and `registryInsights.ts:2815` both select the later notes date. Preserve the single batched target history scan, file history and missing/shallow checkout fallback.
  - `netlify/plugins/indexnow/index.js:9,79–109` sends state across deploy hooks through a fixed temporary file. Keep production gating, request limits and best-effort reporting; scope the live snapshot to the build.
- Keep the TypeScript alias anchored at the config file. `tsconfig.json:8` sets a removed compiler option even though paths already use relative destinations.

## Reference data

- Use one source reference parser and explicit domain indexes.
  - `src/lib/{eventlogs.ts:108,223,389,528,551,registry.ts:60,129–157,211,344}` repeat URL/label parsing, first-known label merging, slug wrappers and manual grouping. `registry.ts:110,328` rereads the same batch for each page.
  - `eventlogs.ts:117–147` repeats category order. `eventLogInsights.ts:946`, `artifactInsights.ts:295` and registry/event detail pages rebuild lookup tables for each item.
  - The KAPE, RECmd and EvtxECmd inputs require different grammars. Preserve comment-delimited batches, section links, alternate XML headers, double escapes, duplicate map keys, provider order, channel overrides, stable slug collisions and malformed-link display.
- Put hive identity, file paths and collection membership together. Keep query syntax with the command that emits it.
  - `src/lib/registry.ts:69–84,352–380`, `registryQueries.ts:3–80,196`, `artifactEvidence.ts:18` maintain parallel hive lists. File names are both required and derived. The event and registry parsers know KAPE cross-links, while detail pages rebuild the reverse lookup.
  - `src/lib/{generators.ts:101,eventQueries.ts:13,registryQueries.ts:126}` repeat PowerShell escaping. The query modules and detail pages duplicate evidence directories and module command templates.
  - Preserve live versus offline roots, CurrentControlSet, provider paths, unmounted files, per-shell wildcard semantics, UserData vs EventData, Security log permissions, and curated event links.
- Separate KAPE file conventions from target traversal and presentation.
  - `src/lib/{kapefiles.ts:11–20,61–67,198–215,kapeModules.ts:32–42,68–95}` repeat disabled-folder handling, YAML boundaries and diagnostics. Keep submodule ordering and optional-module handling.
  - `kapefiles.ts:284–325` traverses the same reference graph repeatedly. `artifactEvidence.ts:37,128–179` rechecks already separated references and mixes evidence formatting with collection ranking. Preserve mixed targets, traversal order, cycles, unresolved children, focused collection weighting, legacy paths and mask filtering.
  - Preserve separate direct references, nested members and deduplicated entries; they have different counts.

## Site and catalogs

- Make the layout own common chrome, keyboard dispatch and theme bootstrap.
  - `src/layouts/Layout.astro:74–149,222–360`, `components/layout/{Header,KeyboardShortcuts}.tsx`, `hooks/useTheme.ts` and `components/search/Search.tsx:178` repeat controller access, shortcuts, typing guards and never-varying switches. Keep pre-paint theme, focus, reduced motion and client navigation behavior.
  - `lib/navigation.ts:26`, `components/search/quickLinks.ts:20`, `components/layout/Header.tsx:40` and homepage links separately encode destinations, keys and icons.
  - `lib/homepage.ts:101–128,455–575` builds search data, counts, links and previews. Previews depend on query order and translated labels. Preserve curated picks and legacy profile fallback.
- Give search results, copy feedback and highlighting one owner each.
  - `components/search/{pagefindClient.ts:11–21,useRecentArtifacts.ts:5–28,Search.tsx:34–59,147–176}` mix display names with command names, duplicate result shapes and timers. Retain stale-request protection, local-storage validation, live announcements and separate ranking for home search.
  - `components/ui/CodeBlock.*`, `lib/{highlight,shikiClient}.ts` duplicate aliases and assume every language is known. Keep separate build and browser engines, plain text fallback, Astro delegation and React island state.
  - `components/ui/{command,dialog,Panel}.*`, `lib/analytics.ts:32`, `styles/global.css:474–991` expose uncalled controls, types, events and styles.
- Scope catalog filtering to its page. Render repeated rows and panels from one template.
  - `pages/{artifacts.astro:436–731,registry/index.astro:294–500,eventlogs/index.astro:291–494,category/[category].astro:260–378}` install overlapping global handlers, timers and manual HTML builders. Keep URL/history, ordering, ID prefix search, category AND filters, keyboard behavior and legacy scenario/filter URLs.
  - `components/artifacts/CategoryFilters.tsx:4–51` hydrates anchors for tracking. `pages/collections.astro:12,183` repeats copying and clamping. Retain six-row previews and distinct category vs compound navigation.
  - Detail templates repeat references, chip lists, expandable source sections, commands and field markup. `components/artifact/ArtifactContent.tsx` wraps static tags. Keep multiple providers, Pagefind attributes, query languages, placeholder suppression and short-remainder thresholds.

## Builder and paths

- Resolve slugs, presets and graphs at the selection boundary.
  - `components/builder/ScriptBuilder.tsx:83–239`, `lib/builder/{config.ts:43,collection.ts:66–135}`, `CollectionPreview.tsx:75–84` conflate slugs and names, rebuild indexes and traverse every row. Keep case-insensitive lookup, leading `!`, raw preview repetitions and missing processors.
  - `components/artifact/PathBrowser.tsx:59–207,297–360`, `lib/kapeEntries.ts:25`, `lib/homepage.ts:256` repeat path joins, filters, toggles and row markup. Keep separate display and collection identity.
- Define output choices and configuration fields once.
  - `components/builder/{OptionsPanel.tsx:59–654,OutputPanel.tsx:8–58}`, `components/artifact/CommandGenerator.tsx:20–43,107`, `lib/builder/{config.ts:25–41,urlState.ts:143}` and `ScriptBuilder.tsx:100` repeat dispatch, formats, defaults, URL construction and secret input rules. Preserve URL allowlists and provider-specific requirements.
  - `lib/generators.ts:71–99,193,243,354,488` and `lib/builder/collection.ts:26` split normalization and destination translation. Keep shell escaping, reserved profiles, locked-file notices, CLI-only switches, custody and line endings.

## Sigma

- Bind engine, settings and asynchronous results to the active editor revision.
  - `components/converter/ConverterLayout.tsx:52–426,530–603,691`, `lib/sigma/{sigma-converter.ts:21–191,worker/workerApi.ts:21–106}` split initialization, retry and cleanup across instances. Single and multi results can lose their backend association. Retain timeouts, lazy loading, mobile scrolling and settings/share formats.
  - `TargetSelector.tsx:210`, `MoreActionsMenu.tsx:13`, `PipelineSelector.tsx:30`, `ConverterInspector.tsx:89–210`, `LoggingRequirements.tsx:177` repeat mode flags, lookups and unreachable empty states.
- Make the backend catalog and worker protocol explicit.
  - `lib/sigma/{backends.ts:10–171,types.ts:25–117,worker/webWorker.ts:158–274}`, `components/converter/OutputPanel.tsx:15` repeat metadata and accept unhandled messages. Preserve compatibility checks, adapter workarounds and deduplicated installations.
  - `scripts/build-sigma-*.ts`, `lib/sigma/worker/pyodide-packages.ts`, `public/sw.js:17` duplicate versions, paths and validator data. Keep release fallback, validator refresh and runtime-only caching.
- Share document analysis, export data and search loading.
  - `lib/sigma/{indentation.ts:65,correlation.ts:12–59,input-kind.ts:76,logsource-requirements.ts:569,validate.ts:44}` independently parse rule text. Preserve collection semantics, editor fallback, missing-reference guidance and asymmetric mappings.
  - `components/converter/ExportDialog.tsx:23–64`, `lib/sigma/{export,templates}.ts` split metadata and filenames. `lib/sigma/sigma-search.ts:52`, `hooks/useSigmaSearch.ts:11`, `SigmaSearchDialog.tsx:153` split caching, counts and debounce cleanup. Retain separate index and full-rule downloads.

## Review decisions

- Use exact KAPE filenames before the URL-slug fallback and keep graph traversal root-first. Normalizing punctuation before lookup confused Notepad with Notepad++; deriving members from children reversed precedence for cyclic mixed targets.
- Group profile entries by the directory that contains `%user%`. Dropping everything before that token redirected paths from legacy profiles and application log folders into `Users`; a recursive entry with no mask could then select an entire profile. Keep the existing source-drive and per-shell quoting conventions.
- Parse source URLs once, then let the references panel handle deduplication and display. KAPE labels were part of the link destination, and event reference parsing truncated parentheses in documentation and recipe links.
- Give Pagefind an explicit title separate from the KAPE command name and the visible heading prefix. Keep query, category and result identity together; stale results could still be selected during debounce. Keep Astro history state on catalog filter changes.
- Pass only script fields to command islands. Keep comments and category data for the path browser. Derive selected formats and preset matches from the same resolved modules used for output.
- Bind async highlights and checks to their input. A previous command could stay visible during highlighting, and a pending search looked like a completed empty result. Allow retries after a failed rule download and only remove obsolete converter caches.
