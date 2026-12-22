import * as Menu from "@radix-ui/react-dropdown-menu";
import { Columns, ExternalLink } from "lucide-react";

import {
  trackConverterBackendChanged,
  trackConverterBackendRequest,
} from "@/lib/analytics";
import { backends, getBackendsByCategory } from "@/lib/sigma/backends";
import {
  describeCorrelationLimit,
  supportsCorrelations,
} from "@/lib/sigma/correlation";
import { GITHUB_URL } from "@/lib/site";

import { ConverterPicker, PickerChoice } from "./ConverterPicker";
import { TargetIcon } from "./TargetIcon";

const BACKEND_REQUEST_URL = `${GITHUB_URL}/issues/new?${new URLSearchParams({
  title: "Converter: add the <name> backend",
  labels: "enhancement",
  body: [
    "**SIEM or EDR:** ",
    "**Query language:** (for example AQL, XQL, LEQL)",
    "**pySigma backend, if you know one:** https://github.com/SigmaHQ/pySigma-plugin-directory",
    "",
    "**What do you use it for?**",
    "",
  ].join("\n"),
})}`;

interface TargetSelectorProps {
  targetName: string;
  selected: string;
  onSelect: (backendId: string) => void;
  multiSelect: boolean;
  selectedMulti: string[];
  onMultiSelect: (backendIds: string[]) => void;
  correlationTypes: string[];
}

function groupBackends(types: string[]) {
  if (!types.length) {
    return [
      { label: "SIEM", items: getBackendsByCategory("siem"), disabled: false },
      { label: "EDR", items: getBackendsByCategory("edr"), disabled: false },
    ];
  }
  return [
    {
      label: "Supports this correlation",
      items: backends.filter((b) => supportsCorrelations(b, types)),
      disabled: false,
    },
    {
      label: "Unsupported for this rule",
      items: backends.filter((b) => !supportsCorrelations(b, types)),
      disabled: true,
    },
  ];
}

export const TargetSelector = ({
  selected,
  onSelect,
  targetName,
  multiSelect,
  selectedMulti,
  onMultiSelect,
  correlationTypes,
}: TargetSelectorProps) => {
  function choose(id: string) {
    if (id !== selected) {
      onSelect(id);
      trackConverterBackendChanged(id, "select");
    }
  }

  function toggle(id: string, checked: boolean) {
    onMultiSelect(
      checked
        ? [...selectedMulti, id]
        : selectedMulti.filter((value) => value !== id)
    );
    trackConverterBackendChanged(id, checked ? "add" : "remove");
  }

  const groups = groupBackends(correlationTypes).map(
    ({ label, items, disabled }) =>
      items.length > 0 ? (
        <Menu.Group aria-label={label} className="picker-group" key={label}>
          <Menu.Label className="picker-label">{label}</Menu.Label>
          {items.map((backend) => {
            const { id, name } = backend;
            const choice = (
              <PickerChoice icon={<TargetIcon id={id} />} name={name} />
            );
            const reason = disabled
              ? describeCorrelationLimit(backend, correlationTypes)
              : undefined;
            if (multiSelect) {
              const checked = selectedMulti.includes(id);
              return (
                <Menu.CheckboxItem
                  checked={checked}
                  disabled={disabled && !checked}
                  key={id}
                  onCheckedChange={(next) => toggle(id, next)}
                  onSelect={(event) => event.preventDefault()}
                  title={reason}
                >
                  {choice}
                </Menu.CheckboxItem>
              );
            }
            return (
              <Menu.RadioItem
                disabled={disabled}
                key={id}
                title={reason}
                value={id}
              >
                {choice}
              </Menu.RadioItem>
            );
          })}
        </Menu.Group>
      ) : null
  );

  return (
    <ConverterPicker
      icon={
        multiSelect ? (
          <Columns aria-hidden="true" size={16} />
        ) : (
          <TargetIcon id={selected} />
        )
      }
      label="Target"
      value={targetName}
    >
      {multiSelect ? (
        groups
      ) : (
        <Menu.RadioGroup onValueChange={choose} value={selected}>
          {groups}
        </Menu.RadioGroup>
      )}
      <Menu.Separator className="picker-divider" />
      <Menu.Item asChild>
        <a
          className="picker-request"
          href={BACKEND_REQUEST_URL}
          onClick={trackConverterBackendRequest}
          rel="noopener noreferrer"
          target="_blank"
        >
          Request a target
          <ExternalLink aria-hidden="true" size={13} />
        </a>
      </Menu.Item>
    </ConverterPicker>
  );
};
