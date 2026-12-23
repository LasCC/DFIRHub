import { getBackend } from "./backends";

// Providers register their own pipelines when the backend loads. Offer them
// before the first conversion, even when automatic conversion is off.
const elastic = {
  ecs_windows: "ECS · Windows",
  ecs_windows_elastic_defend: "ECS · Elastic Defend",
  ecs_windows_old: "ECS · Windows (legacy)",
  ecs_zeek_beats: "ECS · Zeek Beats",
  ecs_zeek_corelight: "ECS · Zeek Corelight",
  ecs_kubernetes: "ECS · Kubernetes",
  ecs_macos_esf: "ECS · macOS ESF",
};

const splunk = {
  splunk_windows: "Splunk Windows",
  splunk_sysmon_acceleration: "Splunk Sysmon acceleration",
  splunk_cim: "Splunk CIM",
};
const pipelinesByTarget: Record<string, Record<string, string>> = {
  splunk,
  splunk_spl2: splunk,
  esql: elastic,
  lucene: elastic,
  eql: elastic,
  opensearch_lucene: elastic,
  open_search_ppl: elastic,
  log_scale: {
    crowdstrike_falcon: "CrowdStrike Falcon",
    crowdstrike_fdr: "CrowdStrike FDR",
  },
  kusto: {
    microsoft_xdr: "Microsoft Defender XDR",
    sentinel_asim: "Sentinel ASIM",
    azure_monitor: "Azure Monitor",
    microsoft_365_defender: "Microsoft 365 Defender",
  },
  secops: { secops_udm: "Google SecOps UDM" },
  sumologic_cse: { sumologic_cse: "Sumo Logic CSE" },
  // Cortex XDR and SentinelOne apply their pipelines internally.
  carbon_black: {
    carbonblack: "Carbon Black",
    carbonblackevents: "Carbon Black Events",
    carbonblackresponse: "Carbon Black Response",
  },
};

export function presetLabel(id: string) {
  const preset = getBackend(id)?.preset;
  return preset && pipelinesByTarget[preset.target]?.[preset.pipeline];
}

export const sharedPipelines = [
  "sysmon",
  "windows-audit",
  "windows-logsources",
];

// A product preset always uses its own schema. The picker configures the
// remaining targets and offers only pipelines they all support.
export function targetPipelines(targets: string[]) {
  const configurable = targets.filter((id) => !getBackend(id)?.preset);
  const options = pipelinesByTarget[configurable[0]] ?? {};
  return Object.fromEntries(
    Object.entries(options).filter(([key]) =>
      configurable.every((id) =>
        Object.hasOwn(pipelinesByTarget[id] ?? {}, key)
      )
    )
  );
}
