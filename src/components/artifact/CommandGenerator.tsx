import { Check, Copy } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";

import { useCopyFeedbackKeyed } from "../../hooks/useCopyFeedback";
import { trackCopyCommand } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { EVIDENCE_FOLDER } from "../../lib/commandText";
import {
  generateBatch,
  generatePowerShell,
  generateWsl,
  hasInvalidScriptPath,
} from "../../lib/generators";
import type { PackedScriptEntry } from "../../lib/kapeEntries";
import { unpackScriptEntry } from "../../lib/kapeEntries";
import { CodeBlock } from "../ui/CodeBlock";
import { Panel } from "../ui/Panel";

const DEFAULT_SOURCE = "C:";
const MAX_SSR_ENTRIES = 64;
const MAX_HIGHLIGHT_CHARS = 24_000;
const subscribeToNothing = () => () => null;
const clientReady = () => true;
const COMMAND_FORMATS = ["powershell", "batch", "wsl"] as const;
type CommandFormat = (typeof COMMAND_FORMATS)[number];

const OUTPUT_DETAILS = {
  powershell: {
    label: "PowerShell",
    language: "powershell",
    generate: generatePowerShell,
  },
  batch: { label: "Batch", language: "batch", generate: generateBatch },
  wsl: { label: "WSL", language: "bash", generate: generateWsl },
} as const;

interface CommandGeneratorProps {
  target: { name: string; entries: PackedScriptEntry[] };
}

const inputClassName =
  "h-9 w-full rounded-md border border-border bg-sunken px-2.5 font-mono text-base outline-none focus:border-primary sm:text-[13px]";

const FormatHint = ({ format }: { format: CommandFormat }) => {
  switch (format) {
    case "powershell": {
      return (
        <span>
          Review the script before you run it. Save it as a .ps1 file and run it
          in an administrator PowerShell window.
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

export const CommandGenerator = ({ target }: CommandGeneratorProps) => {
  const [format, setFormat] = useState<CommandFormat>("powershell");
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [destination, setDestination] = useState(EVIDENCE_FOLDER);
  const [copiedCommand, triggerCopied] = useCopyFeedbackKeyed<string>();

  // Large collections already ship the paths as island props. Avoid duplicating
  // hundreds of KB in the HTML while keeping the heading and controls in place.
  const ready = useSyncExternalStore(
    subscribeToNothing,
    clientReady,
    () => target.entries.length <= MAX_SSR_ENTRIES
  );
  const currentCommand = useMemo(() => {
    if (!(ready && source.trim() && destination.trim())) {
      return "";
    }
    return OUTPUT_DETAILS[format].generate(
      { name: target.name, entries: target.entries.map(unpackScriptEntry) },
      { destination, source }
    );
  }, [ready, format, target, destination, source]);

  if (!target.entries.length) {
    return null;
  }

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
          disabled={!currentCommand}
          onClick={handleCopy}
          type="button"
        >
          {isCopied ? (
            <Check size={13} aria-hidden="true" />
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
          {isCopied ? "Copied" : "Copy"}
        </button>
      }
      footer={<FormatHint format={format} />}
      headingId="commands-heading"
      hint={{
        label: "About collection scripts",
        text: "Source is the drive or folder to read. Destination is where the copies go. Changing these paths updates the script preview. Copy places the script on your clipboard.",
      }}
      title={
        <>
          <img width="23" height="23" src="/sources/terminal.svg" alt="" />
          Collection command
        </>
      }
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

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 border-border border-b p-4 text-[13px]">
        <div className="grid gap-1.5">
          <label className="text-muted-foreground" htmlFor="source-input">
            Source
          </label>
          <input
            className={inputClassName}
            id="source-input"
            onChange={(e) => setSource(e.target.value)}
            placeholder={DEFAULT_SOURCE}
            spellCheck={false}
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
            placeholder={EVIDENCE_FOLDER}
            spellCheck={false}
            type="text"
            value={destination}
          />
        </div>
      </div>

      <div
        aria-busy={!ready}
        className="[&_pre]:max-h-72!"
        id="command-output"
        aria-labelledby={`format-${format}`}
        role="tabpanel"
      >
        {/* Rendering thousands of highlighted tokens on each keystroke
            blocks the source and destination controls on large collections. */}
        {currentCommand.length > MAX_HIGHLIGHT_CHARS ? (
          <div className="shiki-wrapper">
            {/* Match Shiki's keyboard scrolling for an unhighlighted script. */}
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
            <pre tabIndex={0}>
              <code>{currentCommand}</code>
            </pre>
          </div>
        ) : currentCommand ? (
          <CodeBlock code={currentCommand} language={activeTab.language} />
        ) : ready ? (
          <output className="block p-4 text-muted-foreground text-sm">
            {hasInvalidScriptPath({ source, destination })
              ? "Remove double quotes and line breaks from the paths. The script adds its own quotes."
              : "Enter a source and destination to preview the script."}
          </output>
        ) : (
          <div className="grid h-72 place-content-center bg-sunken p-4 text-muted-foreground text-sm">
            {activeTab.label} · {target.entries.length.toLocaleString("en")}{" "}
            paths
          </div>
        )}
      </div>
    </Panel>
  );
};
