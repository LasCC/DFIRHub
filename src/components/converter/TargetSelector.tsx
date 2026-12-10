import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { trackConverterBackendRequest } from "@/lib/analytics";
import {
  backends as allBackends,
  getBackend,
  getBackendsByCategory,
} from "@/lib/sigma/backends";
import { supportsCorrelations } from "@/lib/sigma/correlation";
import type { BackendConfig } from "@/lib/sigma/types";
import { GITHUB_URL } from "@/lib/site";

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

const NO_CORRELATIONS: string[] = [];

interface TargetSelectorProps {
  selected: string;
  onSelect: (backendId: string) => void;
  multiSelect?: boolean;
  selectedMulti?: string[];
  onMultiSelect?: (backendIds: string[]) => void;
  // Correlation types in the rule; targets that cannot convert them are marked.
  correlationTypes?: string[];
}

function BackendButton({
  backend,
  isSelected,
  onClick,
  isCheckbox,
  isUnsupported,
}: {
  backend: BackendConfig;
  isSelected: boolean;
  onClick: () => void;
  isCheckbox?: boolean;
  isUnsupported: boolean;
}) {
  return (
    <button
      aria-pressed={isSelected}
      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
        isSelected
          ? "border-primary/40 bg-primary/10 text-foreground"
          : "border-overlay/[0.06] bg-overlay/[0.02] text-muted-foreground hover:border-overlay/[0.1] hover:text-foreground"
      }`}
      onClick={onClick}
      title={isUnsupported ? "Cannot convert this correlation" : undefined}
      type="button"
    >
      {isCheckbox && (
        <span
          aria-hidden="true"
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
            isSelected
              ? "border-primary bg-primary text-background"
              : "border-overlay/20"
          }`}
        >
          {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      )}
      <span className={`font-medium ${isUnsupported ? "opacity-50" : ""}`}>
        {backend.name}
      </span>
    </button>
  );
}

function BackendGroup({
  label,
  backends,
  isSelected,
  onSelect,
  multiSelect,
  correlationTypes,
}: {
  label: string;
  backends: BackendConfig[];
  isSelected: (id: string) => boolean;
  onSelect: (id: string) => void;
  multiSelect: boolean;
  correlationTypes: string[];
}) {
  if (backends.length === 0) {
    return null;
  }
  return (
    <div>
      <h3 className="mb-2 text-xs font-medium text-muted-foreground">
        {label}
      </h3>
      <div
        aria-label={`${label} backends`}
        className="flex flex-wrap gap-2"
        role={multiSelect ? "group" : "radiogroup"}
      >
        {backends.map((b) => (
          <BackendButton
            backend={b}
            isCheckbox={multiSelect}
            isSelected={isSelected(b.id)}
            isUnsupported={
              correlationTypes.length > 0 &&
              !supportsCorrelations(b, correlationTypes)
            }
            key={b.id}
            onClick={() => onSelect(b.id)}
          />
        ))}
      </div>
    </div>
  );
}

// A correlation rule puts the targets that can convert it first, so the
// picker does not need a label on each target that cannot.
function groupBackends(
  correlationTypes: string[]
): { label: string; backends: BackendConfig[] }[] {
  if (correlationTypes.length === 0) {
    return [
      { backends: getBackendsByCategory("siem"), label: "SIEM" },
      { backends: getBackendsByCategory("edr"), label: "EDR" },
    ];
  }
  return [
    {
      backends: allBackends.filter((b) =>
        supportsCorrelations(b, correlationTypes)
      ),
      label: "Converts this correlation",
    },
    {
      backends: allBackends.filter(
        (b) => !supportsCorrelations(b, correlationTypes)
      ),
      label: "Other targets",
    },
  ];
}

export function TargetSelector({
  selected,
  onSelect,
  multiSelect = false,
  selectedMulti = [],
  onMultiSelect,
  correlationTypes = NO_CORRELATIONS,
}: TargetSelectorProps) {
  const groups = groupBackends(correlationTypes);
  const [open, setOpen] = useState(false);

  const handleClick = (backendId: string) => {
    if (multiSelect && onMultiSelect) {
      const newSelection = selectedMulti.includes(backendId)
        ? selectedMulti.filter((id) => id !== backendId)
        : [...selectedMulti, backendId];
      onMultiSelect(newSelection);
    } else {
      onSelect(backendId);
      // One target: the choice is made, so close like a select does.
      setOpen(false);
    }
  };

  const isSelected = (id: string) =>
    multiSelect ? selectedMulti.includes(id) : selected === id;

  const triggerLabel = multiSelect
    ? `${selectedMulti.length} target${selectedMulti.length === 1 ? "" : "s"}`
    : (getBackend(selected)?.name ?? selected);

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-label={`Convert to: ${triggerLabel}`}
          className="focus-ring flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-primary text-sm transition-colors hover:bg-primary/15 active:scale-[0.98]"
          title="Choose the SIEM or EDR to write the query for"
          type="button"
        >
          <span className="text-primary/70 text-xs">To</span>
          {triggerLabel}
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(540px,calc(100vw-2rem))] space-y-4 p-4">
        <p className="text-muted-foreground text-xs">
          Choose where the query will run.
        </p>
        {groups.map((group) => (
          <BackendGroup
            backends={group.backends}
            correlationTypes={correlationTypes}
            isSelected={isSelected}
            key={group.label}
            label={group.label}
            multiSelect={multiSelect}
            onSelect={handleClick}
          />
        ))}
        <div className="border-border border-t pt-3">
          <a
            className="inline-flex items-center gap-1.5 text-muted-foreground text-xs transition-colors hover:text-primary"
            href={BACKEND_REQUEST_URL}
            onClick={trackConverterBackendRequest}
            rel="noopener noreferrer"
            target="_blank"
          >
            Need another SIEM or EDR? Request it on GitHub
            <ExternalLink aria-hidden="true" className="h-3 w-3" />
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}
