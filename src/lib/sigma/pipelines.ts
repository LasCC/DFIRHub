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

const pipelinesByTarget: Record<string, Record<string, string>> = {
  splunk: {
    splunk_windows: "Splunk Windows",
    splunk_sysmon_acceleration: "Splunk Sysmon acceleration",
    splunk_cim: "Splunk CIM",
  },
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

export const sharedPipelines = [
  "sysmon",
  "windows-audit",
  "windows-logsources",
];

// A comparison applies one pipeline to every target. Only offer the intersection.
export function targetPipelines(targets: string[]) {
  const options = pipelinesByTarget[targets[0]] ?? {};
  return Object.fromEntries(
    Object.entries(options).filter(([key]) =>
      targets.every((id) => Object.hasOwn(pipelinesByTarget[id] ?? {}, key))
    )
  );
}
