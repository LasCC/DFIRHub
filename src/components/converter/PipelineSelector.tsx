import * as Menu from "@radix-ui/react-dropdown-menu";
import { CircleSlash, FileText, Layers, SquareTerminal } from "lucide-react";
import type { ReactNode } from "react";

import { sharedPipelines } from "@/lib/sigma/pipelines";

import { ConverterPicker, PickerChoice } from "./ConverterPicker";

const PIPELINES: Record<string, { label: string; icon: ReactNode }> = {
  sysmon: {
    label: "Sysmon",
    icon: <SquareTerminal aria-hidden="true" size={16} />,
  },
  "windows-audit": {
    label: "Windows audit",
    icon: (
      <svg
        aria-hidden="true"
        fill="currentColor"
        height="16"
        viewBox="-1 -1 26 26"
        width="16"
      >
        <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.9-1.801" />
      </svg>
    ),
  },
  "windows-logsources": {
    label: "Windows log sources",
    icon: <FileText aria-hidden="true" size={16} />,
  },
};

interface PipelineSelectorProps {
  selectedPipeline: string;
  onPipelineChange: (pipeline: string) => void;
  availablePipelines: string[];
  providerPipelines: Record<string, string>;
}

export const PipelineSelector = ({
  selectedPipeline,
  onPipelineChange,
  availablePipelines,
  providerPipelines,
}: PipelineSelectorProps) => {
  // The bundled pipelines can be selected while the Python engine starts.
  const names = availablePipelines.length
    ? availablePipelines
    : sharedPipelines;

  return (
    <ConverterPicker
      icon={<Layers aria-hidden="true" size={16} />}
      label="Pipeline"
      value={
        PIPELINES[selectedPipeline]?.label ??
        providerPipelines[selectedPipeline] ??
        (selectedPipeline || "None")
      }
    >
      <Menu.RadioGroup
        onValueChange={onPipelineChange}
        value={selectedPipeline}
      >
        <Menu.RadioItem value="">
          <PickerChoice
            icon={<CircleSlash aria-hidden="true" size={16} />}
            name="None"
          />
        </Menu.RadioItem>
        {names.map((name) => {
          const { icon, label } = PIPELINES[name] ?? {
            icon: <Layers aria-hidden="true" size={16} />,
            label: name,
          };
          return (
            <Menu.RadioItem key={name} value={name}>
              <PickerChoice icon={icon} name={label} />
            </Menu.RadioItem>
          );
        })}
        {Object.keys(providerPipelines).length > 0 && (
          <>
            <Menu.Separator className="picker-divider" />
            <Menu.Label className="px-2.5 py-1.5 text-xs text-muted-foreground">
              Target pipelines
            </Menu.Label>
            {Object.entries(providerPipelines).map(([id, name]) => (
              <Menu.RadioItem value={id} key={id}>
                <PickerChoice
                  name={name}
                  icon={<Layers aria-hidden="true" size={16} />}
                />
              </Menu.RadioItem>
            ))}
          </>
        )}
      </Menu.RadioGroup>
    </ConverterPicker>
  );
};
