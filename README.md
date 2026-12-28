[![DFIRHub — Digital forensics, explained](docs/dfirhub.svg)](https://dfirhub.com)

[**Open dashboard**](https://dfirhub.com/dashboard) · [Windows](https://dfirhub.com/artifacts) · [Linux](https://dfirhub.com/linux) · [Containers](https://dfirhub.com/containers) · [Kubernetes](https://dfirhub.com/kubernetes) · [Cloud](https://dfirhub.com/cloud) · [Registry](https://dfirhub.com/registry) · [Event&nbsp;logs](https://dfirhub.com/eventlogs) · [Collections](https://dfirhub.com/collections) · [Sigma&nbsp;converter](https://dfirhub.com/converter)

DFIRHub shows where Windows, Linux, containers, Kubernetes and cloud services record activity, how to collect the evidence and what you can infer from it. Search by app name, file path, registry key or event ID.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-mobile-dark.png">
  <source media="(max-width: 600px)" srcset="docs/screenshots/dashboard-mobile-light.png">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark.png">
  <img src="docs/screenshots/dashboard-light.png" alt="DFIRHub dashboard with nine Quick access cards above the reference library. Prefetch and UserAssist are saved, and the Prefetch preview shows the path to .pf files.">
</picture>

## Investigate a program launch

**Did `notepad.exe` run?** Check [Prefetch](https://dfirhub.com/artifact/prefetch) for run times. [UserAssist](https://dfirhub.com/registry/userassist) can show a launch from Explorer. If Windows logged process creation, [event 4688](https://dfirhub.com/eventlogs/security/4688) can tell you which process started it.

On the dashboard, expand a row to see where to find the evidence. Open the reference for collection commands. Bookmark the references you use most, then choose **Customize** to pin them to **Quick access**. Saved and recent references stay in your browser.

<details>
<summary>See the Prefetch paths and PowerShell query</summary>

![Prefetch artifact page with paths on disk, a note about missing files and a copyable PowerShell query for a live system.](docs/screenshots/prefetch.png)

</details>

## Search from the keyboard

Press <kbd>G</kbd> then <kbd>D</kbd> for the dashboard, <kbd>G</kbd> then <kbd>S</kbd> for the converter or <kbd>?</kbd> for the shortcut guide. On macOS, use <kbd>⌘</kbd> in place of <kbd>Ctrl</kbd>.

<details>
<summary><kbd>Ctrl</kbd> + <kbd>K</kbd> · Search all references</summary>

Search for `Chrome`. Use ↑ and ↓ to preview the matches. With the Chrome artifact selected, press <kbd>Ctrl</kbd> + <kbd>C</kbd> to copy its path, <kbd>Ctrl</kbd> + <kbd>S</kbd> to save it or <kbd>Enter</kbd> to open it.

![Global search results for Chrome with filters for each catalog and a preview of the browser’s Bookmarks file path.](docs/screenshots/global-search.png)

</details>

<details>
<summary><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd> · Search SigmaHQ rules in the converter</summary>

Open the [Sigma converter](https://dfirhub.com/converter) and search for `PowerShell`. Filter by platform and severity, check the log source and ATT&CK technique, then press <kbd>Enter</kbd> to import the rule.

![SigmaHQ search filtered to high-severity Windows rules matching PowerShell, with the selected rule’s log source and ATT&CK technique.](docs/screenshots/sigmahq-search.png)

</details>

## Run locally

Use Node 26 and Bun 1.5.0. The Git submodules contain the reference data.

```bash
git clone https://github.com/LasCC/DFIRHub.git
cd DFIRHub
git submodule update --init --recursive
bun install
bun run dev
```

Open [localhost:4321](http://localhost:4321). Run `bun run test` for unit tests and `bun run typecheck` to check TypeScript and Astro components. The latter runs Astro’s pinned TypeScript content mapper. Use `bun run test:e2e` to test the production preview without generating every share card.

## Sources

- [Eric Zimmerman](https://github.com/EricZimmerman) and contributors maintain [KapeFiles](https://github.com/EricZimmerman/KapeFiles), [RECmd](https://github.com/EricZimmerman/RECmd) and the [EvtxECmd maps](https://github.com/EricZimmerman/evtx/tree/master/evtx/Maps) ([MIT](https://github.com/EricZimmerman/evtx/blob/master/LICENSE)).
- [Andrew Rathbun and the DFIRBatch contributors](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.md) maintain [DFIRBatch.reb](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.reb) ([MIT](https://github.com/EricZimmerman/RECmd/blob/master/LICENSE)), the source for the registry entries.
- The converter imports rules from [SigmaHQ](https://github.com/SigmaHQ/sigma) and runs [pySigma](https://github.com/SigmaHQ/pySigma) in your browser. It selects pySigma 2.x or 1.x for each target. Compare loads both engines only when needed. See [converter packages](public/sigma-packages/README.md) for versions and build instructions.

[Dashboard design notes](docs/dashboard-design.md) · [Application icon sources](docs/application-icons.md) · [MIT license](LICENSE)
