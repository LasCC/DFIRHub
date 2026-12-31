import { ChevronDown } from "lucide-react";
import { useId } from "react";

import { cveExamples } from "@/lib/sigma/cve-examples";
import type { SigmaExample } from "@/lib/sigma/sigma-examples";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";

import { ConverterMenu, MenuItem, MenuTrigger } from "./ConverterPicker";

const EXAMPLE_GROUPS: { label: string; examples: SigmaExample[] }[] = [
  { examples: cveExamples, label: "Recent CVE detections" },
  { examples: sigmaExamples, label: "Basics" },
];

interface RuleImportMenuProps {
  onExampleSelect: (yaml: string) => void;
}

export const RuleImportMenu = ({ onExampleSelect }: RuleImportMenuProps) => {
  const id = useId();
  return (
    <>
      <MenuTrigger
        popoverTarget={id}
        className="converter-utility"
        title="Load an example Sigma rule"
      >
        Examples
        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
      </MenuTrigger>
      <ConverterMenu
        id={id}
        align="start"
        aria-label="Example rules"
        className="w-96"
      >
        {EXAMPLE_GROUPS.map((group) => (
          <div className="pb-1" key={group.label}>
            <p className="px-2.5 pt-1.5 pb-1 font-medium text-muted-foreground text-xs">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.examples.map((example) => (
                <MenuItem
                  className="px-2.5 py-2"
                  key={example.title}
                  onClick={() => onExampleSelect(example.yaml)}
                >
                  <span className="block font-medium text-foreground text-sm">
                    {example.title}
                  </span>
                  <span className="mt-0.5 line-clamp-1 block text-muted-foreground text-xs">
                    {example.description}
                  </span>
                </MenuItem>
              ))}
            </div>
          </div>
        ))}
        <p className="px-2.5 pt-2 pb-1 text-[11px] text-muted-foreground/80">
          You can also drop a .yml file on the editor.
        </p>
      </ConverterMenu>
    </>
  );
};
