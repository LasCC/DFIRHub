import type { Monaco, OnMount } from "@monaco-editor/react";
import Editor from "@monaco-editor/react";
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

const EDITOR_OPTIONS = {
  automaticLayout: true,
  ariaLabel: "Sigma rule YAML",
  fontFamily: "'OpenMono', monospace",
  fontSize: 13,
  lineHeight: 20,
  lineNumbers: "on" as const,
  lineNumbersMinChars: 3,
  minimap: { enabled: false },
  padding: { bottom: 16, top: 16 },
  renderLineHighlight: "none" as const,
  scrollBeyondLastLine: false,
  tabSize: 2,
  wordWrap: "on" as const,
};

interface SigmaEditorProps {
  rule: ParsedRule;
  onChange: (value: string) => void;
  onConvert?: () => void;
  engineDiagnostics?: SigmaDiagnostic[] | null;
  lineToReveal?: LineRevealRequest | null;
}

export interface LineRevealRequest {
  line: number;
  requestId: number;
}

type CodeEditor = Parameters<OnMount>[0];

const PASTE_COMMAND_ID = "editor.action.clipboardPasteAction";

async function pasteFromClipboard(editor: CodeEditor) {
  editor.focus();
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      editor.trigger("contextmenu", "paste", { text });
    }
  } catch {
    const shortcut = detectMacPlatform() ? "⌘V" : "Ctrl+V";
    editor
      .getContribution<{
        dispose: () => void;
        showMessage: (
          message: string,
          position: ReturnType<CodeEditor["getPosition"]>
        ) => void;
      }>("editor.contrib.messageController")
      ?.showMessage(
        `The browser blocked clipboard access. Press ${shortcut} to paste.`,
        editor.getPosition()
      );
  }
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
  const [editingPlainText, setEditingPlainText] = useState(false);
  const runConvert = useEffectEvent(() => onConvert?.());

  useEffect(() => {
    if (!instance) {
      return;
    }
    const { editor, monaco } = instance;
    // Monaco's context-menu Paste only runs while the editor text has
    // focus, but the open menu takes focus, so it did nothing. The newest
    // registration of a command id wins, so this replaces it.
    const paste = monaco.editor.registerCommand(PASTE_COMMAND_ID, () =>
      pasteFromClipboard(editor)
    );
    return () => paste.dispose();
  }, [instance]);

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

    // Initial validation
    const previous = lastRule.current;
    lastRule.current = rule;
    if (!previous || previous === rule) {
      validate();
      return;
    }
    // Validate on content change with debounce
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

  const handleBeforeMount = useCallback((monaco: Monaco) => {
    monaco.editor.defineTheme("vesper", {
      base: "vs-dark",
      colors: {
        "editor.background": "#121213",
        "editor.foreground": "#e4e4e7",
        "editor.selectionBackground": "#ff8a5438",
        "editorCursor.foreground": "#ff985b",
        "editorLineNumber.activeForeground": "#e4e4e7",
        "editorLineNumber.foreground": "#898991",
      },
      inherit: true,
      rules: [
        { background: "121213", foreground: "e4e4e7", token: "" },
        { foreground: "99FFE4", token: "string" },
        { foreground: "99FFE4", token: "string.yaml" },
        { foreground: "FFC799", token: "keyword" },
        { foreground: "FFC799", token: "number" },
        { foreground: "98989f", token: "comment" },
        { foreground: "FFC799", token: "type" },
        { foreground: "FFC799", token: "tag" },
      ],
    });
    monaco.editor.defineTheme("trace-light", {
      base: "vs",
      colors: {
        "editor.background": "#ffffff",
        "editor.selectionBackground": "#f2763c30",
        "editorCursor.foreground": "#b3450c",
      },
      inherit: true,
      rules: [
        { foreground: "047857", token: "string" },
        { foreground: "047857", token: "string.yaml" },
        { foreground: "8a460c", token: "type" },
        { foreground: "8a460c", token: "tag" },
      ],
    });
  }, []);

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
      <Editor
        beforeMount={handleBeforeMount}
        defaultLanguage="yaml"
        height="100%"
        loading={null}
        onChange={(val) => onChange(val ?? "")}
        onMount={handleEditorMount}
        options={EDITOR_OPTIONS}
        theme={theme === "light" ? "trace-light" : "vesper"}
        value={rule.text}
      />
      {/* Accept input immediately. Don't replace a focused editor mid-paste. */}
      {(!instance || editingPlainText) && (
        <textarea
          aria-label="Sigma rule YAML"
          className="absolute inset-0 h-full w-full resize-none bg-white p-4 font-mono text-[13px] leading-5 text-foreground dark:bg-sunken"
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
