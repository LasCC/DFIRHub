import { getKeyFields } from "./eventFields";
import type { EventField } from "./eventFields";
import type { EventLogEvent } from "./eventlogs";

export interface EventQuery {
  label: string;
  note?: string;
  code: string;
}

const MAX_COLUMNS = 6;
const MAX_EVENTS = 100;
const EVIDENCE_FOLDER = String.raw`D:\Evidence`;
const SIMPLE_IDENTIFIER = /^[A-Za-z_]\w*$/u;

const quotePowerShell = (value: string): string =>
  `'${value.replaceAll("'", "''")}'`;

function powerShellColumns(fields: EventField[]): string[] {
  const columns = getKeyFields(fields);
  return (columns.length > 0 ? columns : fields)
    .slice(0, MAX_COLUMNS)
    .map((field) => field.name);
}

function powerShellBody(fields: EventField[], usesUserData: boolean): string {
  if (fields.length === 0) {
    return "  Format-List TimeCreated, Id, Message";
  }
  const columns = powerShellColumns(fields).map((name) => {
    const key = SIMPLE_IDENTIFIER.test(name) ? name : quotePowerShell(name);
    const read = usesUserData
      ? `$data.${key}`
      : `$data[${quotePowerShell(name)}]`;
    return `      ${key} = ${read}`;
  });
  const readData = usesUserData
    ? "    $data = ([xml]$_.ToXml()).Event.UserData.FirstChild"
    : [
        "    $data = @{}",
        "    foreach ($field in ([xml]$_.ToXml()).Event.EventData.Data) {",
        "      $data[$field.Name] = $field.'#text'",
        "    }",
      ].join("\n");
  return [
    "  ForEach-Object {",
    readData,
    "    [pscustomobject]@{",
    "      Time = $_.TimeCreated",
    ...columns,
    "    }",
    "  }",
  ].join("\n");
}

export function buildEventQueries(
  event: EventLogEvent,
  fields: EventField[]
): EventQuery[] {
  const usesUserData = event.maps.some((map) =>
    map.sampleXml.includes("<UserData")
  );
  const body = powerShellBody(fields, usesUserData);
  const exportedPath = `${EVIDENCE_FOLDER}\\${event.logFile}`;
  const xpath = `*[System[(EventID=${event.eventId})]]`;
  const isSecurityLog = event.channel === "Security";

  return [
    {
      code: `Get-WinEvent -FilterHashtable @{ LogName = ${quotePowerShell(event.channel)}; Id = ${event.eventId} } -MaxEvents ${MAX_EVENTS} |\n${body}`,
      label: "PowerShell on a live system",
      note: isSecurityLog
        ? "Run as administrator to read the Security log."
        : undefined,
    },
    {
      code: `Get-WinEvent -FilterHashtable @{ Path = ${quotePowerShell(exportedPath)}; Id = ${event.eventId} }`,
      label: "PowerShell on a collected .evtx file",
      note:
        fields.length > 0
          ? "Pipe it into the same ForEach-Object block to get the columns."
          : undefined,
    },
    {
      code: `wevtutil qe "${event.channel}" /q:"${xpath}" /c:${MAX_EVENTS} /rd:true /f:text`,
      label: "wevtutil",
      note: "Built into Windows. /rd:true lists the newest events first.",
    },
    {
      code: [
        "<QueryList>",
        `  <Query Id="0" Path="${event.channel}">`,
        `    <Select Path="${event.channel}">${xpath}</Select>`,
        "  </Query>",
        "</QueryList>",
      ].join("\n"),
      label: "Event Viewer custom view",
      note: "Create Custom View > XML > Edit query manually. Windows Event Forwarding subscriptions take the same query.",
    },
  ];
}
