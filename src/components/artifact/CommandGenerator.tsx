import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";

import { useCopyFeedbackKeyed } from "../../hooks/useCopyFeedback";
import { trackCopyCommand } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { OUTPUT_DETAILS, OUTPUT_FORMATS } from "../../lib/builder/config";
import {
  ARTIFACT_COMMAND_DEFAULTS,
  formatArtifactCommand,
} from "../../lib/builder/kapeCommand";
import { SCRIPT_GENERATORS } from "../../lib/builder/output";
import type { ScriptTarget } from "../../lib/generators";
import { CodeBlock } from "../ui/CodeBlock";
import { Panel } from "../ui/Panel";

const COMMAND_FORMATS = OUTPUT_FORMATS.filter((id) => id !== "cli");
type CommandFormat = (typeof COMMAND_FORMATS)[number];

interface CommandGeneratorProps {
  target: ScriptTarget & { kapeName: string };
  referencedTargetCount: number;
}

const inputClassName =
  "h-8 rounded-lg border border-border bg-background px-2.5 font-mono text-xs outline-none focus:border-primary/50";

const FormatHint = ({ format }: { format: CommandFormat }) => {
  switch (format) {
    case "kape": {
      return (
        <span>
          Run with administrator privileges.{" "}
          <a
            className="text-primary transition-colors hover:text-primary/80"
            href="https://ericzimmerman.github.io/KapeDocs/"
            rel="noopener noreferrer"
            target="_blank"
          >
            KAPE Documentation
          </a>
        </span>
      );
    }
    case "powershell": {
      return (
        <span>
          Save as .ps1 and run as Administrator. Use:{" "}
          <code className="text-primary">
            powershell -ExecutionPolicy Bypass -File script.ps1
          </code>
        </span>
      );
    }
    case "batch": {
      return (
        <span>
          Save as .bat and run as Administrator (right-click → Run as
          administrator).
        </span>
      );
    }
    case "wsl": {
      return (
        <span>
          Save as .sh and run with{" "}
          <code className="text-primary">sudo bash script.sh</code> from WSL.
        </span>
      );
    }
  }
};

export const CommandGenerator = ({
  target,
  referencedTargetCount,
}: CommandGeneratorProps) => {
  const [format, setFormat] = useState<CommandFormat>("kape");
  const [source, setSource] = useState<string>(
    ARTIFACT_COMMAND_DEFAULTS.source
  );
  const [destination, setDestination] = useState<string>(
    ARTIFACT_COMMAND_DEFAULTS.destination
  );
  const [useVss, setUseVss] = useState(false);
  const [useVhdx, setUseVhdx] = useState(false);
  const [copiedId, triggerCopied] = useCopyFeedbackKeyed<string>();

  const currentCommand = useMemo(() => {
    if (format === "kape") {
      return formatArtifactCommand({
        destination,
        kapeName: target.kapeName,
        source,
        vhdx: useVhdx,
        vss: useVss,
      });
    }
    return SCRIPT_GENERATORS[format](target, { destination, source });
  }, [format, target, destination, source, useVss, useVhdx]);

  const handleCopy = async (command: string, id: string) => {
    try {
      await navigator.clipboard.writeText(command);
      trackCopyCommand(id, target.name);
      triggerCopied(id);
      announce("Command copied to clipboard");
    } catch {
      announce("Could not copy the command");
    }
  };

  const activeTab = OUTPUT_DETAILS[format];
  const isCopied = copiedId === format;

  return (
    <Panel
      actions={
        <button
          aria-label={isCopied ? "Copied to clipboard" : "Copy command"}
          className="panel-action focus-ring"
          onClick={() => handleCopy(currentCommand, format)}
          type="button"
        >
          {isCopied ? (
            <Check aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
          ) : (
            <Copy aria-hidden="true" className="h-3.5 w-3.5" />
          )}
          {isCopied ? "Copied" : "Copy"}
        </button>
      }
      footer={<FormatHint format={format} />}
      headingId="commands-heading"
      subtitle={`${activeTab.description} for ${target.name}`}
      title="Collect it"
    >
      <div
        aria-label="Command format selection"
        className="fade-x flex overflow-x-auto border-border border-b px-2"
        role="tablist"
      >
        {COMMAND_FORMATS.map((id) => (
          <button
            aria-controls={`${id}-panel`}
            aria-selected={format === id}
            className={`focus-ring whitespace-nowrap px-3 py-2.5 text-sm transition-colors ${
              format === id
                ? "border-primary border-b-2 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            key={id}
            onClick={() => setFormat(id)}
            role="tab"
            type="button"
          >
            {OUTPUT_DETAILS[id].label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-border border-b px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <label className="text-muted-foreground" htmlFor="source-input">
            Source
          </label>
          <input
            className={`${inputClassName} w-16`}
            id="source-input"
            onChange={(e) => setSource(e.target.value)}
            placeholder={ARTIFACT_COMMAND_DEFAULTS.source}
            type="text"
            value={source}
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-muted-foreground" htmlFor="dest-input">
            Destination
          </label>
          <input
            className={`${inputClassName} w-40`}
            id="dest-input"
            onChange={(e) => setDestination(e.target.value)}
            placeholder={ARTIFACT_COMMAND_DEFAULTS.destination}
            type="text"
            value={destination}
          />
        </div>

        {format === "kape" && (
          <>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                checked={useVss}
                className="h-3.5 w-3.5 accent-primary"
                onChange={(e) => setUseVss(e.target.checked)}
                type="checkbox"
              />
              <span className="font-mono text-muted-foreground">--vss</span>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                checked={useVhdx}
                className="h-3.5 w-3.5 accent-primary"
                onChange={(e) => setUseVhdx(e.target.checked)}
                type="checkbox"
              />
              <span className="font-mono text-muted-foreground">--vhdx</span>
            </label>
          </>
        )}
      </div>

      <div className="[&_pre]:max-h-72!" id={`${format}-panel`} role="tabpanel">
        <CodeBlock code={currentCommand} language={activeTab.language} />
      </div>

      {referencedTargetCount > 0 && (
        <div className="border-border border-t p-3">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs">
            <span className="font-medium text-amber-700 dark:text-amber-400">
              Note:
            </span>{" "}
            <span className="text-muted-foreground">
              This is a compound target that references {referencedTargetCount}{" "}
              other target
              {referencedTargetCount === 1 ? "" : "s"}. The KAPE command
              resolves them natively; the PowerShell/Batch/WSL scripts flatten
              every referenced path into explicit copy commands.
            </span>
          </div>
        </div>
      )}
    </Panel>
  );
};
