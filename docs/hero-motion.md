# DFIRHub hero studies

Run `bun run dev` and open [the gallery](http://127.0.0.1:4321/heroes) on the port Astro prints. The numbered routes are available in development only. The homepage, its CSS glow, its links and its search provide the baseline for each study.

Use the picker or **← / →** to switch designs. While an icon has keyboard focus the arrows move between artifacts. Tab or hover to try each drawing's own motion. Select **×** for the original homepage.

## Reference notes

| Study | What to look for | Inspiration |
| --- | --- | --- |
| 01 · Fan | The tiles open from the folder in sequence. The outside pair rotates the farthest. | [Afshin’s folder sorting interaction on Dribbble](https://dribbble.com/shots/24608472-Folder-sorting-interaction) |
| 02 · Dock | Move slowly across the strip. The closest icon rises and its neighbors slide apart as the pointer approaches. | [Gabriel’s dock](https://x.com/gabriell_lab/status/2060336070059864461) and [Jhey’s magnification demo](https://x.com/jh3yy/status/1695223468071989554) |
| 03 · Wings | The two outer icons settle alongside the headline. Each pair travels a little farther on entry. | [Chadd Weston’s Calaxy reveal](https://x.com/ChaddWeston/status/1979227356574130428) and [Cyvance on Dribbble](https://dribbble.com/shots/27102489-Cyvance-Cybersecurity-Landing-Page-UI-UX-Design) |
| 04 · Wave | A highlight follows the threads between alternating high and low points. | [Enterprise Cybersecurity Platform on Dribbble](https://dribbble.com/shots/27264063-Enterprise-Cybersecurity-Platform) |
| 05 · Orbit | Six icons turn around the folder. Size changes with depth. Point into the orbit to stop it. | [Sajjadul Kibria’s Framer study](https://dribbble.com/shots/25813356-Orbit-Animation-using-Framer) and [David’s circular carousel](https://x.com/davidhaz/status/2104844926601372099) |
| 06 · Cover flow | The row sits below the search field. Side panels turn toward the central panel and reflect in the light. | [Ruslan Pivnyak’s 3D carousel](https://dribbble.com/shots/27407179-Apple-Style-3D-Carousel) and [Icon Museum](https://icon.museum/) |
| 07 · Constellation | Two trails join the scattered icons at the center. Small stars brighten at different times. | [The star trails on X](https://x.com/Abdelhamiiid_/status/2061428745076924538) and [Incari Studio on Dribbble](https://dribbble.com/shots/27684050-Incari-Studio-a-node-based-tool-for-building-HMIs) |
| 08 · Bookends | Two columns flank the copy on wide screens. The folder and search share a center line. | [Adrien Ninet’s Icon Museum post](https://x.com/adrien_ninet/status/2116862984366809326) |
| 09 · Clusters | The six paths lead into the folder. The two groups shift with the pointer at different depths. | [Calaxy’s floating groups](https://x.com/ChaddWeston/status/1979227356574130428) and [Incari’s connection paths](https://dribbble.com/shots/27684050-Incari-Studio-a-node-based-tool-for-building-HMIs) |
| 10 · Horizon | The icons advance along a graduated arc. A light sweeps the dial above the current selection. | [George Railean’s satellite dial](https://dribbble.com/shots/27876420-Satellite-Tracking-Dashboard-Orbit-Dial-UI-Animation) and [Daniella’s Wheel UI](https://dribbble.com/shots/26221138-Wheel-UI) |

[Avstorm’s animated app icons](https://x.com/avstorm/status/2018648814538879031) suggested animating one recognizable detail in each drawing. The Linux penguin blinks, the Kubernetes wheel turns and the top container lifts. All artwork comes from DFIRHub’s existing SVGs.

## Checks

Run `bun scripts/check-hero-previews.ts` with the dev server running. Set `BASE_URL` if using a different port. The script checks desktop and touch layouts, link targets, the picker, keyboard navigation, pause, reduced motion and a search for Event 4688.
