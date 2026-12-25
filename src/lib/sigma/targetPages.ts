import { converterTargetPath } from "../routes";
import { sigmaExamples } from "./sigma-examples";
import examples from "./targetExamples.json" with { type: "json" };

export interface ExampleConversion {
  backend: string;
  pipeline?: string;
}

interface TargetExample extends ExampleConversion {
  label: string;
  language: "kusto" | "python" | "splunk" | "sql" | "text";
  note: string;
}

export interface TargetPage {
  slug: string;
  name: string;
  title: string;
  description: string;
  lede: string;
  examples: TargetExample[];
  fields: { columns: string[]; rows: [string, ...string[]][] };
  // Checked by converting rules with the bundled packages.
  checks: string[];
  cli: { install: string; target: string; pipeline: string };
  source: { label: string; href: string };
}

export const EXAMPLE_RULE = sigmaExamples[0].yaml;

export const targetPages: TargetPage[] = [
  {
    slug: "sigma-to-splunk",
    name: "Splunk",
    title: "Sigma to Splunk Converter (SPL)",
    description:
      "Convert Sigma rules to Splunk SPL online. Compare Windows audit, Sysmon and CIM output and see which rules need changes. Runs in your browser with pySigma.",
    lede: "Paste a Sigma rule and get a Splunk search. The pipeline decides which event ID and field names the search uses.",
    examples: [
      {
        label: "Windows audit",
        backend: "splunk",
        pipeline: "windows-audit",
        language: "splunk",
        note: "For Security log event 4688. The rule's Image field becomes NewProcessName.",
      },
      {
        label: "Sysmon",
        backend: "splunk",
        pipeline: "sysmon",
        language: "splunk",
        note: "For Sysmon event 1. Field names stay as they are in the rule.",
      },
      {
        label: "Splunk CIM",
        backend: "splunk",
        pipeline: "splunk_cim",
        language: "splunk",
        note: "For an accelerated Endpoint data model. Use it in the where clause of a tstats search.",
      },
      {
        label: "SPL2",
        backend: "splunk_spl2",
        pipeline: "splunk_windows",
        language: "sql",
        note: "Reads from the main dataset. Change it to the dataset that holds your events.",
      },
    ],
    fields: {
      columns: ["Windows audit", "Sysmon", "Splunk CIM"],
      rows: [
        ["Image", "NewProcessName", "Image", "Processes.process_path"],
        ["CommandLine", "CommandLine", "CommandLine", "Processes.process"],
        [
          "ParentImage",
          "ParentProcessName",
          "ParentImage",
          "Processes.parent_process_path",
        ],
        [
          "TargetObject",
          "ObjectName",
          "TargetObject",
          "Registry.registry_key_name",
        ],
        [
          "DestinationIp",
          "DestinationIp",
          "DestinationIp",
          "All_Traffic.dest_ip",
        ],
      ],
    },
    checks: [
      "Add your own index and sourcetype. The Splunk Windows pipeline sets a source only when the rule names a log such as Security. A process creation rule gets no filter.",
      "Splunk CIM covers process, registry, file and network rules. DNS, image load and script block rules return an error, and so do fields outside the data model, such as Hashes.",
      "Regular expressions move to a separate regex command after the first search. Put a selective term before it to keep the search fast.",
      "Correlation rules work for event_count, value_count and temporal in SPL. SPL2 output does not support them.",
    ],
    cli: {
      install: "sigma plugin install splunk sysmon",
      target: "splunk",
      pipeline: "sysmon",
    },
    source: {
      label: "pySigma Splunk backend",
      href: "https://github.com/SigmaHQ/pySigma-backend-splunk",
    },
  },
  {
    slug: "sigma-to-kql",
    name: "KQL",
    title: "Sigma to KQL Converter: Sentinel & Defender",
    description:
      "Convert Sigma rules to KQL for Microsoft Sentinel and Defender XDR online. See the table and field names each one uses. Runs in your browser with pySigma.",
    lede: "Paste a Sigma rule and get a KQL query. Sentinel and Defender XDR use different tables, so choose the product you will run it in.",
    examples: [
      {
        label: "Microsoft Sentinel",
        backend: "microsoft_sentinel",
        language: "kusto",
        note: "Uses the ASIM parsers, so one query covers every process source you have normalized.",
      },
      {
        label: "Microsoft Defender XDR",
        backend: "microsoft_defender",
        language: "kusto",
        note: "For advanced hunting. The rule's Image field becomes FolderPath.",
      },
      {
        label: "Azure Monitor",
        backend: "kusto",
        pipeline: "azure_monitor",
        language: "kusto",
        note: "For Windows events in the SecurityEvent table. Choose KQL (Kusto) as the target, then this pipeline.",
      },
    ],
    fields: {
      columns: ["Sentinel ASIM", "Defender XDR", "Azure Monitor"],
      rows: [
        [
          "Process creation table",
          "imProcessCreate",
          "DeviceProcessEvents",
          "SecurityEvent",
        ],
        ["Image", "TargetProcessName", "FolderPath", "NewProcessName"],
        [
          "CommandLine",
          "TargetProcessCommandLine",
          "ProcessCommandLine",
          "CommandLine",
        ],
        ["TargetObject", "RegistryKey", "RegistryKey", "ObjectName"],
        ["DestinationIp", "DstIpAddr", "RemoteIP", "DestinationIp"],
      ],
    },
    checks: [
      "DNS query and PowerShell script block rules return an error in all three pipelines, because none of them maps those rules to a table.",
      "Image load rules convert for Defender XDR only. A rule that uses OriginalFileName also fails for Sentinel, and works for Defender XDR.",
      "Check LogonType in Defender XDR. Sigma rules use numbers such as 10, but DeviceLogonEvents stores names such as Interactive and Network.",
      "With no pipeline, KQL (Kusto) returns only the filter. Add a table name before you run it.",
      "On the command line, the Kusto backend needs sigma-cli 3. Version 4 uses pySigma 2, which the backend does not support yet. This converter loads the matching version for you.",
      "Correlation rules do not convert to KQL here. Convert the base rule, then add your own summarize step.",
    ],
    cli: {
      install: 'pip install "sigma-cli<4" pysigma-backend-kusto',
      target: "kusto",
      pipeline: "microsoft_xdr",
    },
    source: {
      label: "pySigma Kusto backend",
      href: "https://github.com/AttackIQ/pySigma-backend-kusto",
    },
  },
  {
    slug: "sigma-to-elastic",
    name: "Elastic",
    title: "Sigma to Elastic Converter: ES|QL, EQL, Lucene",
    description:
      "Convert Sigma rules to Elastic ES|QL, EQL or Lucene online. Compare the three outputs and the ECS field names. Runs in your browser with pySigma.",
    lede: "Paste a Sigma rule and get an Elastic query in ES|QL, EQL or Lucene. The ECS pipeline renames Windows fields to match Winlogbeat and Elastic Agent.",
    examples: [
      {
        label: "ES|QL",
        backend: "esql",
        pipeline: "ecs_windows",
        language: "sql",
        note: "Lowercases both sides, so matches ignore case like Sigma does. Replace from * with your index pattern.",
      },
      {
        label: "EQL",
        backend: "eql",
        pipeline: "ecs_windows",
        language: "python",
        note: "Starts with any. Change it to process or another event category to search fewer events.",
      },
      {
        label: "Lucene",
        backend: "lucene",
        pipeline: "ecs_windows",
        language: "text",
        note: "For the Kibana search bar in Lucene mode. It keeps the upper and lower case of the rule.",
      },
    ],
    fields: {
      columns: ["ECS field"],
      rows: [
        ["Image", "process.executable"],
        ["CommandLine", "process.command_line"],
        ["ParentImage", "process.parent.executable"],
        ["TargetFilename", "file.path"],
        ["TargetObject", "registry.path"],
        ["QueryName", "dns.question.name"],
        ["ScriptBlockText", "powershell.file.script_block_text"],
        ["LogonType", "winlog.event_data.LogonType"],
      ],
    },
    checks: [
      "Choose an ECS pipeline. Without one, the query keeps Sigma names such as Image and CommandLine, which ECS indices do not have.",
      "ECS Windows does not rename fields in Linux rules. Map those fields yourself.",
      "Use the ECS Elastic Defend pipeline for Elastic Defend data. It searches the .caseless versions of process fields.",
      "Lucene does not ignore case on every field type. Test a rule with a known event before you rely on it.",
      "Correlation rules work for event_count, value_count and temporal in ES|QL. EQL and Lucene output do not support them.",
    ],
    cli: {
      install: "sigma plugin install elasticsearch",
      target: "esql",
      pipeline: "ecs_windows",
    },
    source: {
      label: "pySigma Elasticsearch backend",
      href: "https://github.com/SigmaHQ/pySigma-backend-elasticsearch",
    },
  },
  {
    slug: "sigma-to-crowdstrike",
    name: "CrowdStrike",
    title: "Sigma to CrowdStrike LogScale Converter",
    description:
      "Convert Sigma rules to CrowdStrike LogScale (CQL) queries online. Compare Falcon and FDR output and field names. Runs in your browser with pySigma.",
    lede: "Paste a Sigma rule and get a CrowdStrike LogScale query. The Falcon pipeline picks the event names and renames the fields.",
    examples: [
      {
        label: "CrowdStrike Falcon",
        backend: "log_scale",
        pipeline: "crowdstrike_falcon",
        language: "text",
        note: "For Falcon Next-Gen SIEM. It uses the tagged field #event_simpleName.",
      },
      {
        label: "CrowdStrike FDR",
        backend: "log_scale",
        pipeline: "crowdstrike_fdr",
        language: "text",
        note: "For Falcon Data Replicator events. The event name field has no # tag.",
      },
    ],
    fields: {
      columns: ["Falcon field"],
      rows: [
        ["Image", "ImageFileName"],
        ["CommandLine", "CommandLine"],
        ["ParentImage", "ParentBaseFileName"],
        ["User", "UserName"],
        ["TargetFilename", "TargetFileName"],
        ["QueryName", "DomainName"],
        ["DestinationIp", "RemoteAddressIP4"],
        ["DestinationPort", "RemotePort"],
      ],
    },
    checks: [
      "Choose a CrowdStrike pipeline. Without one, the query has no event name and keeps Sigma field names.",
      "ParentImage becomes a file name, not a path. A rule for \\winword.exe matches winword.exe in any folder.",
      "The Hashes field is not renamed. Replace it with the hash field in your events.",
      "Rules for Windows logs, such as Security event 4624, keep their event ID. They match only if you also send those logs to LogScale.",
      "Correlation rules do not convert to LogScale here.",
    ],
    cli: {
      install: "sigma plugin install crowdstrike",
      target: "log_scale",
      pipeline: "crowdstrike_falcon",
    },
    source: {
      label: "pySigma CrowdStrike backend",
      href: "https://github.com/SigmaHQ/pySigma-backend-crowdstrike",
    },
  },
];

export const EXAMPLE_CONVERSIONS: ExampleConversion[] = targetPages.flatMap(
  (page) => page.examples
);

export function exampleKey({ backend, pipeline }: ExampleConversion): string {
  return pipeline ? `${backend}:${pipeline}` : backend;
}

export function exampleQuery(conversion: ExampleConversion): string {
  const key = exampleKey(conversion);
  const query = (examples as Partial<Record<string, string>>)[key];
  if (!query) {
    throw new Error(`No converted example for ${key}. Run sigma:examples.`);
  }
  return query;
}

export const targetPagePath = ({ slug }: TargetPage) =>
  converterTargetPath(slug);
