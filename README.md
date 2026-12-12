[![DFIRHub: Windows forensics reference](docs/dfirhub.svg)](https://dfirhub.com)

[Artifacts](https://dfirhub.com/artifacts) · [KAPE collections](https://dfirhub.com/collections) · [Registry](https://dfirhub.com/registry) · [Event logs](https://dfirhub.com/eventlogs) · [Sigma converter](https://dfirhub.com/converter)

[DFIRHub](https://dfirhub.com) shows where Windows records activity, how to collect the evidence and what you can infer from it.

**Did `notepad.exe` run?** Check [Prefetch](https://dfirhub.com/artifact/prefetch) for run times. [UserAssist](https://dfirhub.com/registry/userassist) can show a launch from Explorer. If Windows logged process creation, [event 4688](https://dfirhub.com/eventlogs/security/4688) can tell you which process started it.

## Run locally

Use Node 24 and Bun 1.4. The Git submodules contain the reference data.

```bash
git clone https://github.com/LasCC/DFIRHub.git
cd DFIRHub
git submodule update --init --recursive
bun install
bun run dev
```

Open [localhost:4321](http://localhost:4321). Press `?` for keyboard shortcuts.

Run `bun run test` to check your changes. See [development notes](docs/development.md) for builds and data updates.

## Sources

- [Eric Zimmerman](https://github.com/EricZimmerman) and contributors maintain [KapeFiles](https://github.com/EricZimmerman/KapeFiles), [RECmd](https://github.com/EricZimmerman/RECmd) and the [EvtxECmd maps](https://github.com/EricZimmerman/evtx/tree/master/evtx/Maps) ([MIT](https://github.com/EricZimmerman/evtx/blob/master/LICENSE)).
- [Andrew Rathbun and the DFIRBatch contributors](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.md) maintain [DFIRBatch.reb](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.reb) ([MIT](https://github.com/EricZimmerman/RECmd/blob/master/LICENSE)), the source for the registry entries.
- The converter runs [pySigma](https://github.com/SigmaHQ/pySigma) in your browser and can import rules from [SigmaHQ](https://github.com/SigmaHQ/sigma).

[MIT license](LICENSE)
