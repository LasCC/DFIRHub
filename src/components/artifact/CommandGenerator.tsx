import { useMemo, useState } from "react";

import { useCopyFeedbackKeyed } from "../../hooks/useCopyFeedback";
import { trackCopyCommand } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import {
  generateBatch,
  generatePowerShell,
  generateWsl,
} from "../../lib/generators";
import {
  ARTIFACT_COMMAND_DEFAULTS,
  formatArtifactCommand,
} from "../../lib/kapeCommand";
import type { PackedScriptEntry } from "../../lib/kapeEntries";
import { unpackScriptEntry } from "../../lib/kapeEntries";
import { CodeBlock } from "../ui/CodeBlock";
import { Panel } from "../ui/Panel";

const COMMAND_FORMATS = ["kape", "powershell", "batch", "wsl"] as const;
type CommandFormat = (typeof COMMAND_FORMATS)[number];

const OUTPUT_DETAILS = {
  kape: { label: "KAPE", language: "powershell" },
  powershell: {
    label: "PowerShell",
    language: "powershell",
    generate: generatePowerShell,
  },
  batch: { label: "Batch", language: "batch", generate: generateBatch },
  wsl: { label: "WSL", language: "bash", generate: generateWsl },
} as const;

interface CommandGeneratorProps {
  target: { name: string; kapeName: string; entries: PackedScriptEntry[] };
  referencedTargetCount: number;
}

const inputClassName =
  "h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-base outline-none focus:border-primary sm:text-sm";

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
  const [copiedCommand, triggerCopied] = useCopyFeedbackKeyed<string>();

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
    return OUTPUT_DETAILS[format].generate(
      { name: target.name, entries: target.entries.map(unpackScriptEntry) },
      { destination, source }
    );
  }, [format, target, destination, source, useVss, useVhdx]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCommand);
      trackCopyCommand(format, target.name);
      triggerCopied(currentCommand);
      announce("Command copied to clipboard");
    } catch {
      announce("Could not copy the command");
    }
  };

  const activeTab = OUTPUT_DETAILS[format];
  const isCopied = copiedCommand === currentCommand;

  return (
    <Panel
      actions={
        <button
          aria-label={isCopied ? "Copied to clipboard" : "Copy command"}
          className="panel-action focus-ring"
          onClick={handleCopy}
          type="button"
        >
          {isCopied ? "Copied" : "Copy"}
        </button>
      }
      footer={<FormatHint format={format} />}
      headingId="commands-heading"
      title="Collection command"
    >
      <div
        aria-label="Command format selection"
        className="detail-formats"
        role="tablist"
      >
        {COMMAND_FORMATS.map((id, index) => (
          <button
            aria-controls="command-output"
            aria-selected={format === id}
            id={`format-${id}`}
            key={id}
            onClick={() => setFormat(id)}
            onKeyDown={(event) => {
              const count = COMMAND_FORMATS.length;
              const next = {
                ArrowLeft: (index + count - 1) % count,
                ArrowRight: (index + 1) % count,
                Home: 0,
                End: count - 1,
              }[event.key];
              if (next !== undefined) {
                event.preventDefault();
                setFormat(COMMAND_FORMATS[next]);
                document
                  .querySelector<HTMLButtonElement>(
                    `#format-${COMMAND_FORMATS[next]}`
                  )
                  ?.focus();
              }
            }}
            role="tab"
            tabIndex={format === id ? 0 : -1}
            type="button"
          >
            {OUTPUT_DETAILS[id].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 border-border border-b p-4 text-sm sm:p-5">
        <div className="grid gap-1.5">
          <label className="text-muted-foreground" htmlFor="source-input">
            Source
          </label>
          <input
            className={inputClassName}
            id="source-input"
            onChange={(e) => setSource(e.target.value)}
            placeholder={ARTIFACT_COMMAND_DEFAULTS.source}
            type="text"
            value={source}
          />
        </div>

        <div className="grid gap-1.5">
          <label className="text-muted-foreground" htmlFor="dest-input">
            Destination
          </label>
          <input
            className={inputClassName}
            id="dest-input"
            onChange={(e) => setDestination(e.target.value)}
            placeholder={ARTIFACT_COMMAND_DEFAULTS.destination}
            type="text"
            value={destination}
          />
        </div>

        {format === "kape" && (
          <div className="col-span-2 flex gap-5 text-xs">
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
          </div>
        )}
      </div>

      <div
        className="ph-no-capture [&_pre]:max-h-72!"
        id="command-output"
        aria-labelledby={`format-${format}`}
        role="tabpanel"
      >
        <CodeBlock code={currentCommand} language={activeTab.language} />
      </div>

      {referencedTargetCount > 0 && (
        <p className="border-border border-t px-5 py-3 text-muted-foreground text-sm">
          KAPE resolves {referencedTargetCount} linked{" "}
          {referencedTargetCount === 1 ? "target" : "targets"}. The other
          formats list each file path in the script.
        </p>
      )}
    </Panel>
  );
};
