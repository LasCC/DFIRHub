import { ChevronDown } from "lucide-react";
import { useState } from "react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cveExamples } from "@/lib/sigma/cve-examples";
import type { SigmaExample } from "@/lib/sigma/sigma-examples";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";

const EXAMPLE_GROUPS: { label: string; examples: SigmaExample[] }[] = [
  { examples: cveExamples, label: "Recent CVE detections" },
  { examples: sigmaExamples, label: "Basics" },
];

interface RuleImportMenuProps {
  onExampleSelect: (yaml: string) => void;
}

export function RuleImportMenu({ onExampleSelect }: RuleImportMenuProps) {
  const [open, setOpen] = useState(false);

  const chooseExample = (yaml: string) => {
    setOpen(false);
    onExampleSelect(yaml);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-overlay/[0.06] bg-overlay/[0.02] px-2.5 text-muted-foreground text-sm transition-colors hover:border-overlay/[0.12] hover:text-foreground active:scale-[0.98]"
          title="Load an example Sigma rule"
          type="button"
        >
          Examples
          <ChevronDown aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[calc(100vw-2rem)] p-1.5">
        <div className="max-h-96 overflow-y-auto">
          {EXAMPLE_GROUPS.map((group) => (
            <div className="pb-1" key={group.label}>
              <p className="px-2.5 pt-1.5 pb-1 font-medium text-muted-foreground text-xs">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.examples.map((example) => (
                  <button
                    className="focus-ring w-full rounded-md px-2.5 py-2 text-left transition-colors hover:bg-overlay/[0.05]"
                    key={example.title}
                    onClick={() => chooseExample(example.yaml)}
                    type="button"
                  >
                    <span className="block font-medium text-foreground text-sm">
                      {example.title}
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-muted-foreground text-xs">
                      {example.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="px-2.5 pt-2 pb-1 text-[11px] text-muted-foreground/80">
          You can also drop a .yml file on the editor.
        </p>
      </PopoverContent>
    </Popover>
  );
}
