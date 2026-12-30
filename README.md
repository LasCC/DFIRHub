[![DFIRHub — Digital forensics, explained](docs/dfirhub.svg)](https://dfirhub.com)

Search by app, path, registry key or event ID. Find the evidence, see what it records and copy a query for a live system or a collected file.

[**Open dashboard**](https://dfirhub.com/dashboard) · [Sigma converter](https://dfirhub.com/converter) · [Screenshots](docs/screenshots)

## Library

[Windows](https://dfirhub.com/artifacts) · [Linux](https://dfirhub.com/linux) · [Containers](https://dfirhub.com/containers) · [Kubernetes](https://dfirhub.com/kubernetes) · [Cloud](https://dfirhub.com/cloud) · [Registry](https://dfirhub.com/registry) · [Event logs](https://dfirhub.com/eventlogs) · [Collections](https://dfirhub.com/collections)

## Run locally

Use Node 26 and Bun 1.5.0.

```bash
git clone --recurse-submodules https://github.com/LasCC/DFIRHub.git
cd DFIRHub
bun install
bun run dev
```

Open [localhost:4321](http://localhost:4321). Run `bun run test`, `bun run typecheck` or `bun run test:e2e` to check your changes.

<details>
<summary>Sources and credits</summary>

- Eric Zimmerman and contributors — [KapeFiles](https://github.com/EricZimmerman/KapeFiles), [RECmd](https://github.com/EricZimmerman/RECmd) and [EvtxECmd maps](https://github.com/EricZimmerman/evtx/tree/master/evtx/Maps) ([MIT](https://github.com/EricZimmerman/evtx/blob/master/LICENSE)).
- Andrew Rathbun and the [DFIRBatch contributors](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.md) — [DFIRBatch.reb](https://github.com/EricZimmerman/RECmd/blob/master/BatchExamples/DFIRBatch.reb) ([MIT](https://github.com/EricZimmerman/RECmd/blob/master/LICENSE)).
- [SigmaHQ rules](https://github.com/SigmaHQ/sigma) · [pySigma](https://github.com/SigmaHQ/pySigma) · [Converter packages](public/sigma-packages/README.md) · [Application icons](docs/application-icons.md)

</details>

[MIT license](LICENSE)
