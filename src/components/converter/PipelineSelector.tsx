import * as Menu from "@radix-ui/react-dropdown-menu";
import { CircleSlash, LockKeyhole } from "lucide-react";

import { presetLabel, sharedPipelines } from "@/lib/sigma/pipelines";

import { ConverterPicker, PickerChoice } from "./ConverterPicker";

const PIPELINES: Record<string, { label: string; icon: string }> = {
  sysmon: {
    label: "Sysmon",
    icon: "/categories/sysmon.svg",
  },
  "windows-audit": {
    label: "Windows audit",
    icon: "/categories/windows.svg",
  },
  "windows-logsources": {
    label: "Windows log sources",
    icon: "/sources/eventlogs.svg",
  },
};

function PipelineIcon({ name }: { name: string }) {
  if (!name) {
    return <CircleSlash aria-hidden="true" size={16} />;
  }
  return (
    <img
      alt=""
      height={18}
      src={PIPELINES[name]?.icon ?? "/sources/collections.svg"}
      width={18}
    />
  );
}

interface PipelineSelectorProps {
  targets: string[];
  selectedPipeline: string;
  onPipelineChange: (pipeline: string) => void;
  availablePipelines: string[];
  providerPipelines: Record<string, string>;
}

export const PipelineSelector = ({
  targets,
  selectedPipeline,
  onPipelineChange,
  availablePipelines,
  providerPipelines,
}: PipelineSelectorProps) => {
  const fixed = targets.map(presetLabel).filter(Boolean);
  if (fixed.length && fixed.length === targets.length) {
    const label =
      targets[0] === "microsoft_defender" ? "Advanced hunting" : fixed[0];
    return (
      <div
        className="converter-select converter-preset"
        title={fixed.join(" · ")}
      >
        <span className="converter-choice-icon">
          <img alt="" height={18} src="/sources/collections.svg" width={18} />
        </span>
        <span className="converter-label">Pipeline</span>
        <span className="converter-value">
          {fixed.length === 1 ? label : "Per target"}
        </span>
        <LockKeyhole aria-label="Set by target" size={14} />
      </div>
    );
  }
  // The bundled pipelines can be selected while the Python engine starts.
  const names = availablePipelines.length
    ? availablePipelines
    : sharedPipelines;

  return (
    <ConverterPicker
      icon={<PipelineIcon name={selectedPipeline} />}
      label="Pipeline"
      value={
        PIPELINES[selectedPipeline]?.label ??
        providerPipelines[selectedPipeline] ??
        (selectedPipeline || "None")
      }
    >
      {fixed.length > 0 && (
        <>
          <Menu.Label className="picker-label">Set by target</Menu.Label>
          {fixed.map((name) => (
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 text-muted-foreground"
              key={name}
            >
              <LockKeyhole size={14} aria-hidden="true" />
              {name}
            </div>
          ))}
          <Menu.Separator className="picker-divider" />
          <Menu.Label className="picker-label">Other targets</Menu.Label>
        </>
      )}
      <Menu.RadioGroup
        onValueChange={onPipelineChange}
        value={selectedPipeline}
      >
        <Menu.RadioItem value="">
          <PickerChoice icon={<PipelineIcon name="" />} name="None" />
        </Menu.RadioItem>
        {names.map((name) => (
          <Menu.RadioItem key={name} value={name}>
            <PickerChoice
              icon={<PipelineIcon name={name} />}
              name={PIPELINES[name]?.label ?? name}
            />
          </Menu.RadioItem>
        ))}
        {Object.keys(providerPipelines).length > 0 && (
          <>
            <Menu.Separator className="picker-divider" />
            <Menu.Label className="px-2.5 py-1.5 text-xs text-muted-foreground">
              Target pipelines
            </Menu.Label>
            {Object.entries(providerPipelines).map(([id, name]) => (
              <Menu.RadioItem value={id} key={id}>
                <PickerChoice name={name} icon={<PipelineIcon name={id} />} />
              </Menu.RadioItem>
            ))}
          </>
        )}
      </Menu.RadioGroup>
    </ConverterPicker>
  );
};
