import type { ConversionResult } from "@/lib/sigma/types";

import { OutputPanel } from "./OutputPanel";

interface DiffViewProps {
  results: Map<string, ConversionResult>;
  isLoading?: boolean;
}

export const DiffView = ({ results, isLoading }: DiffViewProps) => {
  const entries = [...results.entries()];

  if (entries.length === 0 && !isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-muted-foreground text-sm">
        Select backends and convert a rule to compare outputs side-by-side.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col divide-y divide-overlay/[0.06]">
      {entries.map(([backendId, result]) => (
        <div className="flex-1" key={backendId}>
          <OutputPanel
            backendId={backendId}
            multiMode
            result={result}
            isLoading={isLoading}
          />
        </div>
      ))}
      {entries.length === 0 && isLoading && (
        <div className="flex h-full items-center justify-center p-8">
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            Converting to multiple backends...
          </div>
        </div>
      )}
    </div>
  );
};
