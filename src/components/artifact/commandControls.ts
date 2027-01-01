import { trackCopyCommand } from "../../lib/analytics";
import { announce } from "../../lib/announce";
import { hasInvalidScriptPath } from "../../lib/generators";
import { unpackScriptEntry } from "../../lib/kapeEntries";
import { commandFormats } from "./commandFormats";
import type { CommandTarget } from "./commandFormats";
import { renderScript } from "./renderScript";

export function bindCommands(panel: HTMLElement) {
  const data = panel.querySelector("[data-command-target]");
  const source = panel.querySelector<HTMLInputElement>("#source-input");
  const destination = panel.querySelector<HTMLInputElement>("#dest-input");
  const output = panel.querySelector<HTMLElement>("#command-output");
  const filename = output?.querySelector(".command-toolbar > span");
  const copy = output?.querySelector("button");
  const wrapper = output?.querySelector<HTMLElement>(".shiki-wrapper");
  const pre = wrapper?.querySelector("pre");
  const message = output?.querySelector("output");
  if (!(
    data &&
    source &&
    destination &&
    output &&
    filename &&
    copy &&
    wrapper &&
    pre &&
    message
  )) {
    return;
  }
  const { name, entries } = JSON.parse(data.textContent) as CommandTarget;
  const target = { name, entries: entries.map(unpackScriptEntry) };
  const tabs = panel.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  const hints = panel.querySelectorAll<HTMLElement>("[data-hint]");
  let active: (typeof commandFormats)[number] = commandFormats[0];
  let command = "";
  let feedback: number | undefined;
  let stop: (() => void) | undefined;

  const resetCopy = () => {
    window.clearTimeout(feedback);
    delete copy.dataset.copied;
    copy.ariaLabel = "Copy command";
  };
  const update = () => {
    stop?.();
    resetCopy();
    const paths = { source: source.value, destination: destination.value };
    command =
      paths.source.trim() && paths.destination.trim()
        ? active.generate(target, paths)
        : "";
    copy.disabled = !command;
    wrapper.hidden = !command;
    message.hidden = !!command;
    if (command) {
      stop = renderScript(pre, command, active.language);
    } else {
      message.className = "block p-4 text-muted-foreground text-sm";
      message.textContent = hasInvalidScriptPath(paths)
        ? "Remove double quotes and line breaks from the paths. The script adds its own quotes."
        : "Enter a source and destination to preview the script.";
    }
  };

  tabs.forEach((tab, index) => {
    tab.disabled = false;
    tab.onclick = () => {
      active = commandFormats[index];
      for (const other of tabs) {
        other.ariaSelected = String(other === tab);
        other.tabIndex = other === tab ? 0 : -1;
      }
      for (const hint of hints) {
        hint.hidden = hint.dataset.hint !== active.id;
      }
      output.setAttribute("aria-labelledby", tab.id);
      filename.textContent = active.filename;
      update();
    };
    tab.onkeydown = (event) => {
      const count = tabs.length;
      const next = {
        ArrowLeft: (index + count - 1) % count,
        ArrowRight: (index + 1) % count,
        Home: 0,
        End: count - 1,
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        tabs[next].click();
        tabs[next].focus();
      }
    };
  });

  copy.onclick = async () => {
    const text = command;
    const { id } = active;
    try {
      await navigator.clipboard.writeText(text);
      trackCopyCommand(id, name);
      announce("Command copied to clipboard");
      if (text === command && copy.isConnected) {
        resetCopy();
        copy.dataset.copied = "";
        copy.ariaLabel = "Copied to clipboard";
        feedback = window.setTimeout(resetCopy, 2000);
      }
    } catch {
      announce("Could not copy the command");
    }
  };
  source.oninput = update;
  destination.oninput = update;
  update();
  output.ariaBusy = "false";
  return () => {
    window.clearTimeout(feedback);
    stop?.();
  };
}
