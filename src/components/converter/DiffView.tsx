import { Columns } from "lucide-react";
import type { ReactNode } from "react";

import type { ConversionResult } from "@/lib/sigma/types";

import { Converting } from "./ConversionFlow";
import type { OutputContext } from "./OutputPanel";
import { OutputPanel } from "./OutputPanel";

interface DiffViewProps {
  context: OutputContext;
  targets: string[];
  engineStatus: ReactNode;
  exportMenu: ReactNode;
  results: Map<string, ConversionResult>;
  isLoading: boolean;
}

export const DiffView = ({
  targets,
  context,
  results,
  isLoading,
  engineStatus,
  exportMenu,
}: DiffViewProps) => (
  <div className="converter-comparison">
    <div className="converter-pane-heading">
      <h2>
        <Columns aria-hidden="true" size={17} />
        Compare queries
      </h2>
      {exportMenu}
    </div>
    {engineStatus ??
      (targets.length === 0 ? (
        <p className="p-5 text-muted-foreground text-sm">
          Choose a target to see its query. Select two or more to compare.
        </p>
      ) : isLoading ? (
        <Converting
          name={`${targets.length} ${targets.length === 1 ? "query" : "queries"}`}
          target={targets.length === 1 ? targets[0] : undefined}
        />
      ) : (
        targets.map((backendId) => (
          <OutputPanel
            context={context}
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
