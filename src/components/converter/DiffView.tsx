import { Columns } from "lucide-react";
import type { ReactNode } from "react";

import type { ConversionResult } from "@/lib/sigma/types";

import { OutputPanel } from "./OutputPanel";

interface DiffViewProps {
  targets: string[];
  engineStatus: ReactNode;
  exportMenu: ReactNode;
  results: Map<string, ConversionResult>;
  isLoading: boolean;
}

export const DiffView = ({
  targets,
  results,
  isLoading,
  engineStatus,
  exportMenu,
}: DiffViewProps) => (
  <div className="converter-comparison">
    <div className="converter-pane-heading">
      <h2>
        <Columns aria-hidden="true" size={17} />
        {isLoading ? (
          <output className="converter-converting">
            Converting {targets.length}{" "}
            {targets.length === 1 ? "query" : "queries"}…
          </output>
        ) : (
          "Compare queries"
        )}
      </h2>
      {exportMenu}
    </div>
    {engineStatus ??
      (targets.length === 0 ? (
        <p className="p-5 text-muted-foreground text-sm">
          Choose a target to see its query. Select two or more to compare.
        </p>
      ) : (
        targets.map((backendId) => (
          <OutputPanel
            backendId={backendId}
            key={backendId}
            multiMode
            result={results.get(backendId)}
            isLoading={isLoading}
          />
        ))
      ))}
  </div>
);
