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
      loading="lazy"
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
        title={fixed.join("\n")}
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

  function choice(id: string, name: string) {
    return (
      <PickerChoice
        checked={selectedPipeline === id}
        icon={<PipelineIcon name={id} />}
        key={id}
        name={name}
        onClick={() => onPipelineChange(id)}
      />
    );
  }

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
          <div className="picker-label">Set by target</div>
          {fixed.map((name) => (
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 text-muted-foreground"
              key={name}
            >
              <LockKeyhole size={14} aria-hidden="true" />
              {name}
            </div>
          ))}
          <hr className="picker-divider" />
          <div className="picker-label">Other targets</div>
        </>
      )}
      {choice("", "None")}
      {names.map((name) => choice(name, PIPELINES[name]?.label ?? name))}
      {Object.keys(providerPipelines).length > 0 && (
        <>
          <hr className="picker-divider" />
          <div className="px-2.5 py-1.5 text-xs text-muted-foreground">
            Target pipelines
          </div>
          {Object.entries(providerPipelines).map(([id, name]) =>
            choice(id, name)
          )}
        </>
      )}
    </ConverterPicker>
  );
};
