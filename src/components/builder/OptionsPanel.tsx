import { useState } from "react";

import type {
  BooleanFieldKey,
  ContainerType,
  KapeConfig,
  TextFieldKey,
  TransferType,
} from "../../lib/builder/config";
import {
  CONTAINER_TYPES,
  DEFAULT_CONFIG,
  isSecretField,
  TRANSFER_TYPES,
} from "../../lib/builder/config";
import { Panel } from "../ui/Panel";

interface OptionForm {
  config: KapeConfig;
  onChange: (patch: Partial<Omit<KapeConfig, "targets" | "modules">>) => void;
}

interface OptionsPanelProps extends OptionForm {
  exportFormats: string[];
}

const TABS = [
  { id: "collection", label: "Collection" },
  { id: "processing", label: "Processing" },
  { id: "package", label: "Package" },
  { id: "transfer", label: "Transfer" },
  { id: "advanced", label: "Advanced" },
] as const;
type OptionsTab = (typeof TABS)[number]["id"];

const inputClassName =
  "h-8 w-full rounded-lg border border-border bg-background px-2.5 font-mono text-xs outline-none focus:border-primary/50 disabled:opacity-50";

const FieldLabel = ({
  id,
  label,
  flag,
}: {
  id: string;
  label: string;
  flag?: string;
}) => (
  <label
    className="mb-1 flex items-baseline justify-between gap-2 text-xs"
    htmlFor={id}
  >
    <span className="text-muted-foreground">{label}</span>
    {flag && (
      <code className="font-mono text-[11px] text-muted-foreground">
        {flag}
      </code>
    )}
  </label>
);

interface TextOption {
  field: TextFieldKey;
  label: string;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
}

type TextFieldProps = OptionForm &
  TextOption &
  ({ flag: string; id?: never } | { flag?: never; id: string });

const TextField = ({
  id,
  label,
  field,
  config,
  onChange,
  placeholder,
  hint,
  flag,
  disabled = false,
}: TextFieldProps) => {
  const inputId = id ?? `opt-${flag}`;
  return (
    <div className="min-w-0">
      <FieldLabel flag={flag && `--${flag}`} id={inputId} label={label} />
      <input
        autoComplete="off"
        className={inputClassName}
        disabled={disabled}
        id={inputId}
        onChange={(event) => onChange({ [field]: event.target.value })}
        placeholder={placeholder}
        spellCheck={false}
        type={isSecretField(field) ? "password" : "text"}
        value={config[field]}
      />
      {hint && (
        <p className="mt-1 text-[11px] text-muted-foreground/80">{hint}</p>
      )}
    </div>
  );
};

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  flag?: string;
  disabled?: boolean;
}

const SelectField = <T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  flag,
  disabled = false,
}: SelectFieldProps<T>) => (
  <div className="min-w-0">
    <FieldLabel flag={flag} id={id} label={label} />
    <select
      className={inputClassName}
      disabled={disabled}
      id={id}
      onChange={(event) =>
        onChange(
          options.find((option) => option.value === event.target.value)
            ?.value ?? value
        )
      }
      value={value}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

interface CheckboxFieldProps extends OptionForm {
  flag: string;
  label: string;
  field: BooleanFieldKey;
  disabled?: boolean;
}

const CheckboxField = ({
  flag,
  label,
  field,
  config,
  onChange,
  disabled = false,
}: CheckboxFieldProps) => (
  <label
    className={`flex items-start gap-2 text-xs ${disabled ? "opacity-50" : "cursor-pointer"}`}
  >
    <input
      checked={config[field]}
      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary"
      disabled={disabled}
      onChange={(event) => onChange({ [field]: event.target.checked })}
      type="checkbox"
    />
    <span className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-foreground">{label}</span>
      <code className="font-mono text-[11px] text-muted-foreground">
        {flag}
      </code>
    </span>
  </label>
);

const TabNote = ({ children }: { children: string }) => (
  <p className="mb-3 text-muted-foreground text-xs">{children}</p>
);

const CONTAINER_LABELS: Record<ContainerType, string> = {
  none: "No container",
  vhdx: "VHDX",
  vhd: "VHD",
  zip: "ZIP",
};
const TRANSFER_LABELS: Record<TransferType, string> = {
  none: "None",
  sftp: "SFTP server",
  s3: "S3 bucket (keys)",
  s3url: "S3 pre-signed URL",
  azure: "Azure Blob (SAS URI)",
};
const CONTAINER_OPTIONS = CONTAINER_TYPES.map((value) => ({
  value,
  label: CONTAINER_LABELS[value],
}));
const TRANSFER_OPTIONS = TRANSFER_TYPES.map((value) => ({
  value,
  label: TRANSFER_LABELS[value],
}));

type TransferOption = TextOption & { flag: string; fullWidth?: boolean };
const TRANSFER_FIELDS: Record<
  Exclude<TransferType, "none">,
  TransferOption[]
> = {
  sftp: [
    {
      field: "sftpServer",
      flag: "scs",
      label: "Server",
      placeholder: "sftp.example.com",
    },
    {
      field: "sftpPort",
      flag: "scp",
      label: "Port",
      placeholder: DEFAULT_CONFIG.sftpPort,
    },
    { field: "sftpUser", flag: "scu", label: "User" },
    { field: "sftpPassword", flag: "scpw", label: "Password" },
    {
      field: "sftpDirectory",
      flag: "scd",
      label: "Directory",
      hint: "No leading slash.",
      placeholder: "cases/2026-001",
      fullWidth: true,
    },
  ],
  s3: [
    { field: "s3Provider", flag: "s3p", label: "Provider" },
    {
      field: "s3Region",
      flag: "s3r",
      label: "Region",
      placeholder: "eu-west-1",
    },
    { field: "s3Bucket", flag: "s3b", label: "Bucket" },
    {
      field: "s3KeyPrefix",
      flag: "s3kp",
      label: "Key prefix",
      placeholder: "CASE-001/%m",
    },
    { field: "s3AccessKey", flag: "s3k", label: "Access key" },
    { field: "s3Secret", flag: "s3s", label: "Secret" },
    {
      field: "s3SessionToken",
      flag: "s3st",
      label: "Session token",
      hint: "Temporary credentials only.",
      fullWidth: true,
    },
  ],
  s3url: [
    {
      field: "s3Url",
      flag: "s3url",
      label: "Pre-signed URL",
      hint: "A PUT URL. No other S3 switches are used.",
    },
  ],
  azure: [
    {
      field: "azureSasUri",
      flag: "asu",
      label: "SAS URI",
      hint: "Container SAS with write access.",
    },
  ],
};

const TransferFields = ({
  form,
  options,
}: {
  form: OptionForm;
  options: TransferOption[];
}) => {
  const fields = options.map(({ fullWidth, ...option }) => {
    const field = <TextField key={option.field} {...form} {...option} />;
    return fullWidth ? (
      <div key={option.field} className="sm:col-span-2">
        {field}
      </div>
    ) : (
      field
    );
  });
  return fields.length === 1 ? (
    fields[0]
  ) : (
    <div className="grid gap-3 sm:grid-cols-2">{fields}</div>
  );
};

const CollectionTab = (form: OptionForm) => {
  const hasTargets = form.config.targets.length > 0;
  return (
    <div>
      {!hasTargets && (
        <TabNote>Select a target to edit collection options.</TabNote>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          {...form}
          field="tsource"
          disabled={!hasTargets}
          flag="tsource"
          label="Source"
          placeholder={DEFAULT_CONFIG.tsource}
        />
        <TextField
          {...form}
          field="tdest"
          disabled={!hasTargets}
          flag="tdest"
          hint="%m = host · %d = date"
          label="Destination"
          placeholder={DEFAULT_CONFIG.tdest}
        />
      </div>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <CheckboxField
          {...form}
          field="vss"
          disabled={!hasTargets}
          flag="--vss"
          label="Search Volume Shadow Copies"
        />
        <CheckboxField
          {...form}
          field="deduplicate"
          disabled={!hasTargets}
          flag="--tdd"
          label="Skip duplicate files (SHA-1)"
        />
        <CheckboxField
          {...form}
          field="tflush"
          disabled={!hasTargets}
          flag="--tflush"
          label="Clear destination first"
        />
      </div>
    </div>
  );
};

const ProcessingTab = ({ exportFormats, ...form }: OptionsPanelProps) => {
  const { config, onChange } = form;
  const hasModules = config.modules.length > 0;
  return (
    <div>
      {!hasModules && (
        <TabNote>Select a module to edit processing options.</TabNote>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          {...form}
          field="msource"
          disabled={!hasModules}
          flag="msource"
          label="Module source"
          placeholder="Uses --tdest"
        />
        <TextField
          {...form}
          field="mdest"
          disabled={!hasModules}
          flag="mdest"
          label="Module destination"
          placeholder={DEFAULT_CONFIG.mdest}
        />
        <SelectField
          disabled={!hasModules}
          flag="--mef"
          id="opt-mef"
          label="Export format"
          onChange={(exportFormat) => onChange({ exportFormat })}
          options={[
            { label: "Module default", value: "" },
            ...exportFormats.map((format) => ({
              label: format,
              value: format,
            })),
          ]}
          value={config.exportFormat}
        />
      </div>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <CheckboxField
          {...form}
          field="zipModules"
          disabled={!hasModules}
          flag="--zm"
          label="Zip module output"
        />
        <CheckboxField
          {...form}
          field="mflush"
          disabled={!hasModules}
          flag="--mflush"
          label="Clear module destination first"
        />
      </div>
    </div>
  );
};

const PackageTab = (form: OptionForm) => {
  const { config, onChange } = form;
  const hasTargets = config.targets.length > 0;
  const isVirtualDisk =
    config.container === "vhdx" || config.container === "vhd";
  return (
    <div>
      {!hasTargets && (
        <TabNote>Select a target to package the collection.</TabNote>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          disabled={!hasTargets}
          id="opt-container"
          label="Container"
          onChange={(container) => onChange({ container })}
          options={CONTAINER_OPTIONS}
          value={config.container}
        />
        <TextField
          {...form}
          field="containerName"
          disabled={!hasTargets || config.container === "none"}
          id="opt-container-name"
          label="Base name"
          placeholder={DEFAULT_CONFIG.containerName}
        />
      </div>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <CheckboxField
          {...form}
          field="zipContainer"
          disabled={!(hasTargets && isVirtualDisk)}
          flag="--zv"
          label="Zip the VHD(X)"
        />
      </div>
      <div className="mt-3 sm:max-w-xs">
        <TextField
          {...form}
          field="zipPassword"
          flag="zpw"
          hint="Used for every zip output."
          label="Zip password"
        />
      </div>
    </div>
  );
};

const TransferTab = (form: OptionForm) => {
  const { config, onChange } = form;
  return (
    <div>
      <div className="sm:max-w-sm">
        <SelectField
          id="opt-transfer"
          label="Upload to"
          onChange={(transfer) => onChange({ transfer })}
          options={TRANSFER_OPTIONS}
          value={config.transfer}
        />
      </div>

      {config.transfer === "none" ? (
        <p className="mt-3 text-muted-foreground text-xs">
          No upload. Files stay at the destination.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <TransferFields
            form={form}
            options={TRANSFER_FIELDS[config.transfer]}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              {...form}
              field="transferComment"
              hint="Defaults to the host name."
              id="opt-comment"
              label="Comment"
              placeholder={config.caseId || "CASE-001"}
            />
            <div className="flex items-end pb-1.5">
              <CheckboxField
                {...form}
                field="keepLocalCopy"
                flag="--rlc"
                label="Keep the local copy after upload"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const AdvancedTab = (form: OptionForm) => (
  <div className="grid gap-5 lg:grid-cols-2">
    <div>
      <h3 className="mb-2 font-medium text-xs text-muted-foreground">Case</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          {...form}
          field="caseId"
          id="opt-case"
          label="Case ID"
          placeholder="CASE-001"
        />
        <TextField
          {...form}
          field="examiner"
          id="opt-examiner"
          label="Examiner"
        />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground/80">
        Written to collection-info.txt.
      </p>
    </div>

    <div>
      <h3 className="mb-2 font-medium text-xs text-muted-foreground">Run</h3>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <CheckboxField
          {...form}
          field="debug"
          flag="--debug"
          label="Debug log"
        />
        <CheckboxField
          {...form}
          field="trace"
          flag="--trace"
          label="Trace log (slow)"
        />
        <CheckboxField
          {...form}
          field="gui"
          flag="--gui"
          label="Keep window open"
        />
        <CheckboxField
          {...form}
          field="linear"
          flag="--ul"
          label="Batch: one at a time"
        />
        <CheckboxField
          {...form}
          field="cleanup"
          flag="--cu"
          label="Batch: clean up after"
        />
      </div>
    </div>
  </div>
);

export const OptionsPanel = ({ exportFormats, ...form }: OptionsPanelProps) => {
  const [activeTab, setActiveTab] = useState<OptionsTab>("collection");
  return (
    <Panel
      headingId="options-heading"
      title="Options"
      toolbar={
        <fieldset
          aria-label="Option groups"
          className="m-0 flex w-full flex-wrap gap-1 border-0 p-0"
        >
          {TABS.map((tab) => (
            <button
              aria-controls="options-panel"
              aria-pressed={activeTab === tab.id}
              className={`focus-ring h-8 shrink-0 rounded-md px-3 text-sm transition-colors ${
                activeTab === tab.id
                  ? "bg-overlay/[0.08] font-medium text-foreground"
                  : "text-muted-foreground hover:bg-overlay/[0.04] hover:text-foreground"
              }`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </fieldset>
      }
    >
      <div className="p-3 sm:p-4" id="options-panel">
        {activeTab === "collection" && <CollectionTab {...form} />}
        {activeTab === "processing" && (
          <ProcessingTab {...form} exportFormats={exportFormats} />
        )}
        {activeTab === "package" && <PackageTab {...form} />}
        {activeTab === "transfer" && <TransferTab {...form} />}
        {activeTab === "advanced" && <AdvancedTab {...form} />}
      </div>
    </Panel>
  );
};
