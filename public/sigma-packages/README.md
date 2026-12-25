# Converter packages

The converter uses separate Pyodide workers because both versions of pySigma import as `sigma`. Each target starts its compatible worker on demand. A comparison only offers pipelines shared by the configurable targets.

| Engine | Targets | Windows and Sysmon pipelines |
| --- | --- | --- |
| pySigma 2.5.0 | Splunk, Splunk SPL2, Datadog Cloud SIEM, Rapid7 InsightIDR, Elastic ES\|QL, Lucene and EQL, OpenSearch Lucene and PPL, CrowdStrike LogScale | 3.1.0 and 3.1.0 |
| pySigma 1.5.1 | Kusto, Microsoft Sentinel, Microsoft Defender XDR, Google SecOps, Sumo Logic, Carbon Black, Cortex XDR, SentinelOne | 2.0.1 and 2.0.0 |

Microsoft Sentinel and Microsoft Defender XDR use the [Kusto backend](https://github.com/AttackIQ/pySigma-backend-kusto) with the Sentinel ASIM and Microsoft XDR pipelines respectively. Each keeps its own schema in Compare. The pipeline selector applies to the remaining targets.

[Rapid7 InsightIDR](https://github.com/SigmaHQ/pySigma-backend-insightidr) uses its built-in pipeline and returns a simple LEQL search. [Datadog](https://github.com/SigmaHQ/pySigma-backend-datadog) keeps custom attribute names. Check them against the fields in your logs. [Splunk SPL2](https://github.com/SigmaHQ/pySigma-backend-splunk) defaults to the main dataset.

The [target list](../../src/lib/sigma/backends.ts) determines which worker runs. See the [package builder](../../scripts/build-sigma-packages.ts) for pinned plugins and the [worker configuration](../../src/lib/sigma/worker/pyodide-packages.ts) for engine versions.

## Rebuild

Run `bun install --frozen-lockfile` followed by `bun run sigma:packages` from the repository root. The builder resolves each environment separately, writes both lockfiles and retains the wheels used by either engine. The locks record SHA-256 digests. Check the [pipeline names](../../src/lib/sigma/pipelines.ts) against the updated plugins and test both an individual query and a mixed comparison in the browser.

Then run `bun run sigma:examples` to refresh the queries on the [target pages](../../src/lib/sigma/targetPages.ts). Check the field names and limits on those pages against the new output.

## WebAssembly builds

The native wheels come from [Detection Studio’s Pyodide builds](https://github.com/northsh/detection.studio/tree/15569ebd08e02dd0ba4bdc0ca221458449d370a6/packages/pysigma-node/src/wheels). Their sources and build instructions are in that directory. Keep the wheels compatible with CPython 3.14 and the Emscripten 2026.0 ABI when updating Pyodide. Check the published hashes before rebuilding.

- jq 1.13.0 with [jq notices](JQ-LICENSES.txt)
- google-re2 1.1.20261208 and PyYAML 6.0.5 with [RE2 and PyYAML notices](RE2-PYYAML-LICENSES.txt)
