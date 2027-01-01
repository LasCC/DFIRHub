import { Check, Copy } from "lucide-react";

import { EVIDENCE_FOLDER } from "../../lib/commandText";
import { unpackScriptEntry } from "../../lib/kapeEntries";
import { serializeJsonForScript } from "../../lib/seo";
import { Panel } from "../ui/Panel";
import { commandFormats } from "./commandFormats";
import type { CommandTarget } from "./commandFormats";

const DEFAULT_SOURCE = "C:";
const MAX_SSR_ENTRIES = 64;
const inputClassName =
  "h-9 w-full rounded-md border border-border bg-sunken px-2.5 font-mono text-base outline-none focus:border-primary sm:text-[13px]";

// Render once at build time. The page enhances these native controls when
// the panel becomes visible, without hydrating a React tree.
export function CommandGenerator({ target }: { target: CommandTarget }) {
  if (!target.entries.length) {
    return null;
  }

  const [initial] = commandFormats;
  // Large collections already include the paths below. Keep the controls
  // in place without sending hundreds of KB of generated text as well.
  const preview =
    target.entries.length <= MAX_SSR_ENTRIES
      ? initial.generate(
          { name: target.name, entries: target.entries.map(unpackScriptEntry) },
          { destination: EVIDENCE_FOLDER, source: DEFAULT_SOURCE }
        )
      : "";

  return (
    <Panel
      className="command-generator"
      footer={
        <>
          <span data-hint="powershell">
            Review the script before you run it. Save it as a .ps1 file and run
            it in an administrator PowerShell window.
          </span>
          <span data-hint="batch" hidden>
            Save as .bat and run as Administrator (right-click → Run as
            administrator).
          </span>
          <span data-hint="wsl" hidden>
            Save as .sh and run with{" "}
            <code className="text-primary">sudo bash collect.sh</code> from WSL.
          </span>
        </>
      }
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
      <script
        type="application/json"
        data-command-target=""
        dangerouslySetInnerHTML={{ __html: serializeJsonForScript(target) }}
      />
      <div
        aria-label="Command format selection"
        className="detail-formats"
        role="tablist"
      >
        {commandFormats.map(({ id, label }, index) => (
          <button
            aria-controls="command-output"
            aria-selected={index === 0}
            id={`format-${id}`}
            key={id}
            role="tab"
            tabIndex={index === 0 ? 0 : -1}
            type="button"
            disabled
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 border-border border-b p-4 text-[13px]">
        {[
          ["source-input", "Source", DEFAULT_SOURCE],
          ["dest-input", "Destination", EVIDENCE_FOLDER],
        ].map(([id, label, value]) => (
          <div className="grid gap-1.5" key={id}>
            <label className="text-muted-foreground" htmlFor={id}>
              {label}
            </label>
            <input
              className={inputClassName}
              id={id}
              placeholder={value}
              spellCheck={false}
              type="text"
              defaultValue={value}
            />
          </div>
        ))}
      </div>
      <div
        aria-busy="true"
        className="[&_pre]:max-h-72!"
        id="command-output"
        aria-labelledby={`format-${initial.id}`}
        role="tabpanel"
      >
        <div className="command-toolbar">
          <span className="font-mono">{initial.filename}</span>
          <button
            aria-label="Copy command"
            className="panel-action panel-action-primary command-copy focus-ring"
            disabled
            type="button"
          >
            <span className="copy-action-idle">
              <Copy size={13} aria-hidden="true" />
              Copy<span className="command-label"> command</span>
            </span>
            <span className="copy-action-done">
              <Check size={13} aria-hidden="true" /> Copied
            </span>
          </button>
        </div>
        <div className="shiki-wrapper" hidden={!preview}>
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll the script. */}
          <pre className="shiki" tabIndex={0}>
            <code className="tok-text block">{preview}</code>
          </pre>
        </div>
        <output
          hidden={!!preview}
          className="grid h-72 place-content-center bg-sunken p-4 text-muted-foreground text-sm"
        >
          {initial.label} script for{" "}
          {target.entries.length.toLocaleString("en")} paths
        </output>
      </div>
    </Panel>
  );
}
