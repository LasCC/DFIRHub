[![DFIRHub — Digital forensics, explained](docs/dfirhub.svg)](https://dfirhub.com)

[**Open dashboard**](https://dfirhub.com/dashboard) · [Windows](https://dfirhub.com/artifacts) · [Linux](https://dfirhub.com/linux) · [Containers](https://dfirhub.com/containers) · [Kubernetes](https://dfirhub.com/kubernetes) · [Cloud](https://dfirhub.com/cloud) · [Registry](https://dfirhub.com/registry) · [Event&nbsp;logs](https://dfirhub.com/eventlogs) · [Collections](https://dfirhub.com/collections) · [Sigma&nbsp;converter](https://dfirhub.com/converter)

DFIRHub shows where Windows, Linux, containers, Kubernetes and cloud services record activity, how to collect the evidence and what you can infer from it. Search by app name, file path, registry key or event ID.

## Explore by topic

On the [homepage](https://dfirhub.com), hover over an icon or use <kbd>Tab</kbd> and the arrow keys to explore a topic. The Aurora glow takes its colors from the selected icon. The search hint and four suggested links change with it, keeping anything you’ve typed intact.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/homepage-mobile-dark.png">
  <source media="(max-width: 600px)" srcset="docs/screenshots/homepage-mobile-light.png">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/homepage-dark.png">
  <img src="docs/screenshots/homepage-light.png" alt="DFIRHub homepage with the Prefetch folder centered over an amber and violet glow. The search box offers links to Prefetch, SSH logins, event 4624 and UserAssist.">
</picture>

The icons move right every five seconds, bringing Windows to the center first. Use **Pause animation** beside the suggestions to hold a topic in place. If you prefer reduced motion, the icons stay still and you can choose a topic yourself.

## Investigate a program launch

**Did `notepad.exe` run?** Check [Prefetch](https://dfirhub.com/artifact/prefetch) for run times. [UserAssist](https://dfirhub.com/registry/userassist) can show a launch from Explorer. If Windows logged process creation, [event 4688](https://dfirhub.com/eventlogs/security/4688) can tell you which process started it.

On the dashboard, choose **Execution** to narrow the library to program launches. Expand a row to see where to find the evidence. Open the reference for collection commands. Bookmark the references you use most, then choose **Customize** to pin them to **Quick access**. Saved and recent references stay in your browser.

To browse by category, expand a library using the chevron beside its name. For example, expand **Registry** and choose **Program execution**. A purple line connects the two, and the number beside the category shows how many references it contains. Select the library name to open the full catalog.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-mobile-dark.png">
  <source media="(max-width: 600px)" srcset="docs/screenshots/dashboard-mobile-light.png">
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark.png">
  <img src="docs/screenshots/dashboard-light.png" alt="DFIRHub reference library with activity shortcuts and saved Prefetch and UserAssist entries. The expanded Prefetch row shows the path to .pf files.">
</picture>

<details>
<summary>See the Prefetch paths and PowerShell query</summary>

![Prefetch artifact page with paths on disk, a note about missing files and a copyable PowerShell query for a live system.](docs/screenshots/prefetch.png)

</details>

## Search from the keyboard

Press <kbd>G</kbd> then <kbd>D</kbd> for the dashboard, <kbd>G</kbd> then <kbd>S</kbd> for the converter or <kbd>?</kbd> for the shortcut guide. On macOS, use <kbd>⌘</kbd> in place of <kbd>Ctrl</kbd>.

<details>
<summary><kbd>Ctrl</kbd> + <kbd>K</kbd> · Search all references</summary>

Choose a library to see recent, saved and suggested references before you type. Use ↑ and ↓ to preview an item. With Prefetch selected, press <kbd>Ctrl</kbd> + <kbd>C</kbd> to copy its path, <kbd>Ctrl</kbd> + <kbd>S</kbd> to save it or <kbd>Enter</kbd> to open it.

![Quick find with the Artifacts library selected, a recent Prefetch path in the preview, a saved Amcache reference and suggestions including JumpLists and SRUM.](docs/screenshots/global-search.png)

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

[Application icon sources](docs/application-icons.md) · [MIT license](LICENSE)
