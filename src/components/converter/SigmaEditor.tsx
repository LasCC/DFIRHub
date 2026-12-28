import type { EditorProps, Monaco, OnMount } from "@monaco-editor/react";
import Editor, { loader } from "@monaco-editor/react";
import * as Menu from "@radix-ui/react-context-menu";
import {
  ClipboardPaste,
  Copy,
  Scissors,
  TextSelect,
  SquareTerminal,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { detectMacPlatform } from "@/hooks/useIsMac";
import { useResolvedTheme } from "@/hooks/useTheme";
import { trackSigmaRuleImported } from "@/lib/analytics";
import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { SigmaDiagnostic } from "@/lib/sigma/validate";
import { validateSigmaRule, validateYamlSyntax } from "@/lib/sigma/validate";

import { registerEditorThemes } from "./editorTheme";

const EDITOR_OPTIONS = {
  automaticLayout: true,
  contextmenu: false,
  ariaLabel: "Sigma rule YAML",
  fontFamily: "'OpenMono', monospace",
  fontSize: 13,
  hideCursorInOverviewRuler: true,
  lineHeight: 21,
  lineNumbers: "on" as const,
  lineNumbersMinChars: 3,
  minimap: { enabled: false },
  overviewRulerBorder: false,
  padding: { bottom: 16, top: 16 },
  renderLineHighlight: "line" as const,
  renderLineHighlightOnlyWhenFocus: true,
  scrollbar: { horizontalScrollbarSize: 9, verticalScrollbarSize: 9 },
  scrollBeyondLastLine: false,
  tabSize: 2,
  wordWrap: "on" as const,
};

interface SigmaEditorProps {
  rule: ParsedRule;
  fromMonaco: boolean;
  onChange: (value: string, origin?: "monaco") => void;
  onConvert?: () => void;
  engineDiagnostics?: SigmaDiagnostic[] | null;
  lineToReveal?: LineRevealRequest | null;
}

export interface LineRevealRequest {
  line: number;
  requestId: number;
}

type CodeEditor = Parameters<OnMount>[0];

// Monaco's loader appends its stylesheet just before it resolves. Mounting
// before that stylesheet loads paints the native IME field above the YAML.
function useEditorOptions() {
  const [options, setOptions] = useState<EditorProps["options"]>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function prepare() {
      // The native editor stays usable if the CDN is unavailable.
      const monaco = await loader.init().catch(() => null);
      if (!monaco || signal.aborted) {
        return;
      }
      // Wrap hyphenated rule IDs like the native textarea on phones.
      const breaks = monaco.editor.EditorOptions.wordWrapBreakAfterCharacters;
      const ready = () =>
        setOptions({
          ...EDITOR_OPTIONS,
          wordWrapBreakAfterCharacters: `${breaks.defaultValue}-`,
        });
      const styles = document.head.querySelector<HTMLLinkElement>(
        'link[rel="stylesheet"][href$="/vs/editor/editor.main.css"]'
      );
      if (styles && !styles.sheet) {
        styles.addEventListener("load", ready, { once: true, signal });
      } else {
        ready();
      }
    }
    prepare();
    return () => controller.abort();
  }, []);
  return options;
}

function EditorMenu({
  editor,
  onManualPaste,
}: {
  editor: CodeEditor;
  onManualPaste: () => void;
}) {
  function run(command: string) {
    editor.focus();
    editor.trigger("keyboard", command, null);
  }

  async function paste() {
    // Read under the menu's user gesture, before focus leaves the document.
    const model = editor.getModel();
    const version = model?.getVersionId();
    try {
      const text = await navigator.clipboard.readText();
      if (
        !text ||
        !model ||
        model.isDisposed() ||
        model.getVersionId() !== version
      ) {
        onManualPaste();
        return;
      }
      editor.focus();
      editor.trigger("keyboard", "paste", { text });
    } catch {
      onManualPaste();
    }
  }

  return (
    <Menu.Portal>
      <Menu.Content
        aria-label="Rule editor"
        className="converter-menu converter-picker converter-context"
        onCloseAutoFocus={(event) => event.preventDefault()}
        loop
      >
        <Menu.Item onSelect={() => run("editor.action.clipboardCutAction")}>
          <Scissors size={15} aria-hidden="true" />
          Cut
        </Menu.Item>
        <Menu.Item onSelect={() => run("editor.action.clipboardCopyAction")}>
          <Copy size={15} aria-hidden="true" />
          Copy
        </Menu.Item>
        <Menu.Item onSelect={paste}>
          <ClipboardPaste size={15} aria-hidden="true" />
          Paste
        </Menu.Item>
        <Menu.Separator className="picker-divider" />
        <Menu.Item onSelect={() => run("editor.action.selectAll")}>
          <TextSelect size={15} aria-hidden="true" />
          Select all
        </Menu.Item>
        <Menu.Item onSelect={() => run("editor.action.changeAll")}>
          <TextSelect size={15} aria-hidden="true" />
          Change all occurrences
        </Menu.Item>
        <Menu.Item onSelect={() => run("editor.action.quickCommand")}>
          <SquareTerminal size={15} aria-hidden="true" />
          Command palette
        </Menu.Item>
      </Menu.Content>
    </Menu.Portal>
  );
}

function toMonacoMarkers(monaco: Monaco, diagnostics: SigmaDiagnostic[]) {
  return diagnostics.map((d) => ({
    endColumn: d.endCol,
    endLineNumber: d.endLine,
    message: d.message,
    severity:
      d.severity === "error"
        ? monaco.MarkerSeverity.Error
        : d.severity === "warning"
          ? monaco.MarkerSeverity.Warning
          : monaco.MarkerSeverity.Info,
    startColumn: d.startCol,
    startLineNumber: d.startLine,
  }));
}

export const SigmaEditor = ({
  rule,
  fromMonaco,
  onChange,
  onConvert,
  engineDiagnostics,
  lineToReveal,
}: SigmaEditorProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const [instance, setInstance] = useState<{
    editor: CodeEditor;
    monaco: Monaco;
  } | null>(null);
  const theme = useResolvedTheme();
  const options = useEditorOptions();
  const [editingPlainText, setEditingPlainText] = useState(false);
  const runConvert = useEffectEvent(() => onConvert?.());

  const [manualPaste, setManualPaste] = useState(false);
  const pasteField = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (manualPaste) {
      pasteField.current?.focus();
    }
  }, [manualPaste]);
  function closePaste() {
    setManualPaste(false);
    instance?.editor.focus();
  }

  useEffect(() => {
    if (!instance) {
      return;
    }
    const { editor, monaco } = instance;
    const action = editor.addAction({
      id: "convert-sigma-rule",
      label: "Convert Sigma Rule",
      keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
      run: () => runConvert(),
    });
    return () => action.dispose();
  }, [instance]);

  const lastRule = useRef<ParsedRule | null>(null);
  useEffect(() => {
    if (!instance) {
      return;
    }
    const { editor, monaco } = instance;
    const model = editor.getModel();
    if (!model) {
      return;
    }
    const validate = () => {
      const diagnostics = engineDiagnostics
        ? validateYamlSyntax(rule)
        : validateSigmaRule(rule);
      monaco.editor.setModelMarkers(
        model,
        "sigma-validation",
        toMonacoMarkers(monaco, diagnostics)
      );
      monaco.editor.setModelMarkers(
        model,
        "pysigma-validation",
        toMonacoMarkers(monaco, engineDiagnostics ?? [])
      );
    };

    const previous = lastRule.current;
    lastRule.current = rule;
    if (!previous || previous === rule) {
      validate();
      return;
    }
    const timer = setTimeout(validate, 300);
    return () => clearTimeout(timer);
  }, [instance, rule, engineDiagnostics]);

  useEffect(() => {
    const editor = instance?.editor;
    if (!(editor && lineToReveal)) {
      return;
    }
    editor.revealLineInCenter(lineToReveal.line);
    editor.setPosition({ column: 1, lineNumber: lineToReveal.line });
    editor.focus();
  }, [instance, lineToReveal]);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
    if (e.dataTransfer.types.includes("Files")) {
      setIsDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      dragCounter.current = 0;
      setIsDragging(false);

      const file = [...e.dataTransfer.files].find((f) =>
        /\.ya?ml$/iu.test(f.name)
      );
      if (!file) {
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onChange(reader.result);
          trackSigmaRuleImported("file");
        }
      };
      reader.readAsText(file);
    },
    [onChange]
  );

  const handleEditorMount: OnMount = (editor, monaco) => {
    // Monaco adds an unlabeled touch keyboard control on iOS. Initialize
    // its lazy contribution now so we can name the native focus target.
    if (
      navigator.maxTouchPoints &&
      editor.getContribution("editor.contrib.iPadShowKeyboard")
    ) {
      const keyboard = editor.getDomNode()?.querySelector(".iPadShowKeyboard");
      keyboard?.setAttribute("aria-label", "Show keyboard for Sigma rule");
    }
    setInstance({ editor, monaco });
  };

  return (
    <div
      className="relative min-h-0 flex-1"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-primary/50 bg-primary/5">
          <span className="text-sm text-primary">Drop .yml file here</span>
        </div>
      )}
      <Menu.Root modal={false}>
        <Menu.Trigger asChild disabled={!instance || editingPlainText}>
          <div className="h-full">
            {/* Sending an older render back to Monaco during fast typing can
                overwrite newer edits. Only replace text from outside the editor. */}
            {options && (
              <Editor
                defaultValue={rule.text}
                beforeMount={registerEditorThemes}
                defaultLanguage="yaml"
                height="100%"
                loading={null}
                onChange={(val) => onChange(val ?? "", "monaco")}
                onMount={handleEditorMount}
                options={options}
                theme={`dfirhub-${theme}`}
                value={fromMonaco ? undefined : rule.text}
              />
            )}
          </div>
        </Menu.Trigger>
        {instance && (
          <EditorMenu
            editor={instance.editor}
            onManualPaste={() => setManualPaste(true)}
          />
        )}
      </Menu.Root>
      {manualPaste && instance && (
        <div className="converter-paste">
          <label htmlFor="native-rule-paste">
            Paste here with right-click or{" "}
            {detectMacPlatform() ? "⌘V" : "Ctrl+V"}.
          </label>
          <button
            type="button"
            className="converter-utility"
            onClick={closePaste}
            aria-label="Cancel paste"
          >
            <X aria-hidden="true" size={16} />
          </button>
          <textarea
            id="native-rule-paste"
            ref={pasteField}
            rows={2}
            placeholder="Paste Sigma YAML"
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                closePaste();
              }
            }}
            onPaste={(event) => {
              event.preventDefault();
              const text = event.clipboardData.getData("text/plain");
              if (text) {
                closePaste();
                instance.editor.trigger("keyboard", "paste", { text });
              }
            }}
          />
        </div>
      )}
      {/* Accept input immediately. Don't replace a focused editor mid-paste. */}
      {(!instance || editingPlainText) && (
        <textarea
          aria-label="Sigma rule YAML"
          className="converter-plain absolute inset-0 h-full w-full resize-none"
          onBlur={() => setEditingPlainText(false)}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setEditingPlainText(true)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              onConvert?.();
            }
          }}
          spellCheck={false}
          value={rule.text}
        />
      )}
    </div>
  );
};
