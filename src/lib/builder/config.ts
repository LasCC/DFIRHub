import type { ScriptEntry } from "../kapeEntries";

export interface BuilderTarget {
  slug: string;
  name: string;
  kapeName: string;
  description: string;
  category: string;
  isCompound: boolean;
  entries: ScriptEntry[];
  childSlugs: string[];
}

export type { KapeModule as BuilderModule } from "../kapeModules";

export const CONTAINER_TYPES = ["none", "vhdx", "vhd", "zip"] as const;
export const TRANSFER_TYPES = ["none", "sftp", "s3", "s3url", "azure"] as const;
const SCRIPT_FORMATS = ["powershell", "batch", "wsl"] as const;
export const OUTPUT_FORMATS = ["kape", "cli", ...SCRIPT_FORMATS] as const;

export type ContainerType = (typeof CONTAINER_TYPES)[number];
export type TransferType = (typeof TRANSFER_TYPES)[number];
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];
export type ScriptFormat = (typeof SCRIPT_FORMATS)[number];

export const OUTPUT_DETAILS = {
  kape: {
    label: "KAPE",
    language: "powershell",
    fileName: "kape-command.txt",
    description: "KAPE command line",
  },
  cli: {
    label: "_kape.cli",
    language: "text",
    fileName: "_kape.cli",
    description: "KAPE batch file",
  },
  powershell: {
    label: "PowerShell",
    language: "powershell",
    fileName: "collect.ps1",
    description: "PowerShell script",
  },
  batch: {
    label: "Batch",
    language: "batch",
    fileName: "collect.bat",
    description: "Windows batch script",
  },
  wsl: {
    label: "WSL",
    language: "bash",
    fileName: "collect.sh",
    description: "WSL/Linux bash script",
  },
} as const satisfies Record<
  OutputFormat,
  { label: string; language: string; fileName: string; description: string }
>;

export function isScriptFormat(format: OutputFormat): format is ScriptFormat {
  return (SCRIPT_FORMATS as readonly OutputFormat[]).includes(format);
}

export interface KapeConfig {
  targets: string[];
  modules: string[];
  tsource: string;
  tdest: string;
  vss: boolean;
  tflush: boolean;
  deduplicate: boolean;
  msource: string;
  mdest: string;
  mflush: boolean;
  exportFormat: string;
  zipModules: boolean;
  container: ContainerType;
  containerName: string;
  zipContainer: boolean;
  zipPassword: string;
  transfer: TransferType;
  sftpServer: string;
  sftpPort: string;
  sftpUser: string;
  sftpPassword: string;
  sftpDirectory: string;
  s3Provider: string;
  s3Region: string;
  s3Bucket: string;
  s3AccessKey: string;
  s3Secret: string;
  s3SessionToken: string;
  s3KeyPrefix: string;
  s3Url: string;
  azureSasUri: string;
  transferComment: string;
  keepLocalCopy: boolean;
  debug: boolean;
  trace: boolean;
  gui: boolean;
  cleanup: boolean;
  linear: boolean;
  caseId: string;
  examiner: string;
  format: OutputFormat;
}

export const DEFAULT_CONFIG: KapeConfig = {
  azureSasUri: "",
  caseId: "",
  cleanup: false,
  container: "none",
  containerName: "evidence",
  debug: false,
  deduplicate: true,
  examiner: "",
  exportFormat: "",
  format: "kape",
  gui: false,
  keepLocalCopy: false,
  linear: false,
  mdest: "D:\\KAPE\\%m\\Modules",
  mflush: false,
  modules: [],
  msource: "",
  s3AccessKey: "",
  s3Bucket: "",
  s3KeyPrefix: "",
  s3Provider: "spAmazonS3",
  s3Region: "",
  s3Secret: "",
  s3SessionToken: "",
  s3Url: "",
  sftpDirectory: "",
  sftpPassword: "",
  sftpPort: "22",
  sftpServer: "",
  sftpUser: "",
  targets: [],
  tdest: "D:\\KAPE\\%m\\Targets",
  tflush: false,
  trace: false,
  transfer: "none",
  transferComment: "",
  tsource: "C:",
  vss: false,
  zipContainer: true,
  zipModules: false,
  zipPassword: "",
};

export type TextFieldKey = {
  [Key in keyof KapeConfig]: string extends KapeConfig[Key] ? Key : never;
}[keyof KapeConfig];

export type BooleanFieldKey = {
  [Key in keyof KapeConfig]: KapeConfig[Key] extends boolean ? Key : never;
}[keyof KapeConfig];

export const SECRET_FIELDS = [
  "zipPassword",
  "sftpPassword",
  "s3AccessKey",
  "s3Secret",
  "s3SessionToken",
  "s3Url",
  "azureSasUri",
] as const satisfies readonly TextFieldKey[];

export type SecretField = (typeof SECRET_FIELDS)[number];

export function isSecretField(field: keyof KapeConfig): field is SecretField {
  return (SECRET_FIELDS as readonly string[]).includes(field);
}

export function hasSecrets(config: KapeConfig): boolean {
  return SECRET_FIELDS.some((field) => config[field].trim() !== "");
}
