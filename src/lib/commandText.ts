export interface ReferenceQuery {
  id: string;
  label: string;
  note?: string;
  code: string;
  language: "batch" | "powershell" | "xml" | "bash";
}

export const EVIDENCE_FOLDER = String.raw`D:\Evidence`;
export const PARSED_FOLDER = String.raw`D:\Parsed`;

export const quotePowerShell = (value: string): string =>
  `'${value.replaceAll("'", "''")}'`;

export function quoteBashSingle(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`;
}
