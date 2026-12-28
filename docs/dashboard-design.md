# DFIRHub dashboard

An analyst who knows an event ID should be able to open it without choosing a catalog first. Someone exploring a machine should be able to scan related artifacts, check paths and keep their place. Those two tasks shaped the dashboard.

## Entry points

The public homepage at `/` keeps its own title, canonical URL, introduction, search and investigation links. The Dashboard links lead to a separate static page at `/dashboard`. This preserves a distinct destination for each task. Google documents how [permanent redirects signal a canonical change](https://developers.google.com/search/docs/crawling-indexing/301-redirects) and how it [discovers ordinary links](https://developers.google.com/search/docs/crawling-indexing/links-crawlable).

An installed app opens at `/dashboard`. Its [manifest ID](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/id) stays at the previous start URL, `/`. Saved and Recent are also available as app shortcuts. Each browser stores its own bookmarks, five most recent references, sidebar choice and quick access order. A copied dashboard URL carries the current view, filters, sort and page. Opening a Saved link on another device shows that device’s bookmarks.

## What shaped the interface

| Reference | Application in DFIRHub |
| --- | --- |
| The supplied file manager, [Dribbble dashboards](https://dribbble.com/search/dashboard), [Outcrowd’s dark layout](https://dribbble.com/shots/27447553-Dark-Dashboard-UI) and [task manager](https://dribbble.com/shots/27301400-Task-Manager-Dashboard-UI) | The sidebar lies flat on the frame around the page. The page has 28 px corners, and the current tab opens into it. Panels use 20 px, with tighter curves on controls. Dark graphite separates navigation, content and controls. Instrument Sans carries labels and OpenMono keeps evidence easy to distinguish. |
| [Collect UI](https://collectui.com/designs/dashboard-ui-design-inspiration) and [Elastic’s document explorer](https://www.elastic.co/docs/explore-analyze/discover/document-explorer) | The primary surface is a sortable table. A row opens a preview in place, with copy and bookmark actions always available. On narrow screens the source and category move under the name. |
| [Bklit recipes](https://bklit.com/recipes) and [React Bits Fan Hover](https://pro.reactbits.dev/docs/components/fan-hover) | Original SVGs identify each source and the converter. Colored grain and fanning layers give the shortcuts depth. The table stays still. |
| [Linear’s redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) and [favorites](https://linear.app/docs/favorites) | The same navigation follows a reference into the converter. Users can replace a shortcut with a saved page, reorder the slots or collapse them to make room. |
| [Raycast lists](https://developers.raycast.com/api-reference/user-interface/list) and [GitHub shortcuts](https://docs.github.com/en/get-started/accessibility/keyboard-shortcuts) | Local search and global search have separate jobs. The palette shows source filters, recent results, destinations and actions for the highlighted result. The converter keeps its own SigmaHQ shortcut. |
| [WAI disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) and [interaction animation guidance](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) | Preview controls expose their open state. Keyboard navigation includes section links and an Escape path back to the trigger. Reduced motion removes the card fan and entrance motion. |

## Homepage, reference pages and sharing

[Collect UI’s landing pages](https://collectui.com/designs/landing-page-ui-design-inspiration), [Outcrowd’s centered layout](https://dribbble.com/shots/27880468-Payment-Platform-Landing-Page) and [Zajno’s dimensional illustrations](https://dribbble.com/shots/27848306-AI-Financial-Intelligence-Website) informed the large heading and hand-drawn objects above the search field. The smaller mobile composition keeps search and suggestions in reach. Collections and the Sigma converter sit alongside the reference catalogs. The activity guide pairs each investigation question with direct links and a short explanation of what to look for. Native radio buttons let readers switch activities with the arrow keys, even when JavaScript is unavailable.

The [Bklit recipes](https://bklit.com/recipes) and [React Bits halftone wave](https://pro.reactbits.dev/docs/components/halftone-wave) suggested a way to connect the illustrations. In the hero, the icons sit above a curved horizon lit by a grainy rim of light. Every five seconds the next icon moves to the center and the light takes its color. The light drifts slowly until the reader pauses it. Reduced motion shows a still frame. On ultrawide displays the light fades before the edges of the canvas. A fainter grain in the same style lights the footer and the surface behind each catalog icon. The footer links straight to saved and recent references.

The distinct shapes and highlights in [Kevin Rach’s app icons](https://dribbble.com/shots/27162465-3D-App-Icons-Set-Magical-Canvas-Motion-Generation-Theme-Lib) influenced the custom source and category artwork. Each reference reuses its catalog artwork and keeps its file, hive or event metadata beside the summary. Social images reuse the same symbols, palette and typography.

The [Dribbble developer platform](https://dribbble.com/shots/27447632-Developer-Platform-UI-API-Webhook-Dashboard) and the [React Bits inset browser](https://pro.reactbits.dev/docs/components/browser-window) inspired the query panel. The method selector moves between examples and the code sits inside its own rounded frame. On phones, shortcuts jump past long lists to the query and collection scripts. Compact view hides repeated notes while retaining every matching path and its copy action.

The small information buttons explain path patterns, query methods, registry keys and event fields. Following [W3C guidance on hover and focus](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html), readers can move the pointer over a hint and dismiss it with Escape. Touch users can tap again or tap elsewhere.

The [application artwork inventory](application-icons.md) records the source of each local PNG. Exact artifact IDs, Registry slugs and event channels map to these assets in `src/lib/applicationIcons.ts`. Browser release channels can have distinct marks. Shared caches and cross-product tasks use purpose-specific illustrations from `public/categories/`. The same lookup supplies the social cards. No external icon service sees which references someone opens.

## Search and quick actions

[Mikołaj Dobrucki’s Sanity search](https://dribbble.com/shots/24055859-Sanity-documentation-search) pairs a compact list with a readable preview. The [dark command menu](https://dribbble.com/shots/26712295-Command-Menu-Dark-Mode) and [unified dashboard search](https://dribbble.com/shots/26707728-Unified-Smart-Search-for-Admin-Dashboards) by Dmitry Sergushkin influenced the source filters, small product marks and keyboard actions. [Arda C. Mete’s command menu](https://dribbble.com/shots/27189476-Command-Menu-CMD-K) informed the grouping of recent items and destinations.

DFIRHub keeps the search field focused while the arrow keys move the selection. The reference preview reads the summary from the same Pagefind fragment as the result. Press `⌘ S` or `Ctrl S` in the field to save the reference. Press `⌘ C` or `Ctrl C` to copy its path, key, log file or link. Highlighted text takes precedence.

In the converter, `⌘ Shift K` or `Ctrl Shift K` opens SigmaHQ. Platform and severity apply to the entire ranked set before the first 50 rules are shown. Search by a complete ATT&CK sub-technique to match that tag, or enter its parent ID to include every sub-technique. Copy a rule ID and paste it into the field to return to the exact rule. On a phone, tapping a rule opens its details. Tap Import rule to load it into the editor.

Commands open on PowerShell or a built-in Windows tool where available. KapeFiles remains credited for the underlying path definitions and collections. Copying a location returns the path, registry key or log file. Collections without an individual location use a link.

## Brand assets

Inspector keeps DFIRHub’s original fedora and round glasses. The orange brim and dark lenses match the dashboard’s illustrated icons. Edit [the source SVG](../public/favicon.svg) and run `bun scripts/build-icons.ts` to regenerate the browser and installed-app icons and the [README banner](dfirhub.svg). The maskable icon leaves room around the brim and both lenses.

The full build produces 1200 × 630 PNG images. The homepage, converter and reference images keep their URLs. Dashboard, catalog and category pages get their own cards under `/og/pages/`. The generator reuses the app’s vector artwork, measures titles with the actual fonts and caches each background for the build.

## Three flows to try

1. Press `G` then `D`, type `/` and search for `4624`. Use the down arrow to focus the first match, the right arrow to preview it and Enter to open it. Back restores the filtered directory.
2. Save Prefetch, choose **Customize** on the dashboard and assign it to the first slot. Clear Recent and check that the bookmark is still in Saved.
3. Open search with `⌘ K` or `Ctrl K`. Find the converter, then press `⌘ Shift K` or `Ctrl Shift K` to browse SigmaHQ rules. The two editor panes resize independently of the sidebar.
