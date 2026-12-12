import type { Monaco, OnMount } from "@monaco-editor/react";
import Editor from "@monaco-editor/react";
import { Command, CornerDownLeft } from "lucide-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { detectMacPlatform, useIsMac } from "@/hooks/useIsMac";
import { trackSigmaRuleImported } from "@/lib/analytics";
import type { ParsedRule } from "@/lib/sigma/parse-rule";
import type { SigmaDiagnostic } from "@/lib/sigma/validate";
import { validateSigmaRule, validateYamlSyntax } from "@/lib/sigma/validate";

const EDITOR_OPTIONS = {
  automaticLayout: true,
  fontFamily: "'Berkeley Mono', monospace",
  fontSize: 13,
  lineNumbers: "on" as const,
  minimap: { enabled: false },
  padding: { bottom: 12, top: 12 },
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
  const isMac = useIsMac();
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
        "editor.background": "#101010",
        "editor.foreground": "#b0b0b0",
        "editor.lineHighlightBackground": "#101010",
        "editor.selectionBackground": "#ffffff15",
        "editorCursor.foreground": "#b0b0b0",
        "editorLineNumber.activeForeground": "#b0b0b0",
        "editorLineNumber.foreground": "#505050",
      },
      inherit: true,
      rules: [
        { background: "101010", foreground: "b0b0b0", token: "" },
        { foreground: "99FFE4", token: "string" },
        { foreground: "99FFE4", token: "string.yaml" },
        { foreground: "FFC799", token: "keyword" },
        { foreground: "FFC799", token: "number" },
        { foreground: "505050", token: "comment" },
        { foreground: "FFC799", token: "type" },
        { foreground: "FFC799", token: "tag" },
      ],
    });
  }, []);

  const handleEditorMount: OnMount = (editor, monaco) =>
    setInstance({ editor, monaco });

  return (
    <section
      aria-label="Sigma rule editor with file drop support"
      className="h-full"
    >
      <div
        className="relative flex h-full flex-col bg-editor"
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
        <div className="flex items-center justify-between border-overlay/[0.06] border-b px-4 py-2">
          {/* bg-editor stays dark in both themes — use explicit dark-on-dark colors here */}
          <span className="font-medium text-sm text-zinc-100">
            Sigma rule
            <span className="ml-2 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-xs text-zinc-400">
              YAML
            </span>
          </span>
          <span className="hidden md:block">
            <kbd
              className="kbd gap-0.5"
              title={`Convert (${isMac ? "⌘↵" : "Ctrl+Enter"})`}
            >
              {isMac ? (
                <Command aria-hidden="true" className="h-3 w-3" />
              ) : (
                <span aria-hidden="true">Ctrl</span>
              )}
              <CornerDownLeft aria-hidden="true" className="h-3 w-3" />
              <span className="sr-only">
                {isMac ? "Command Enter" : "Control Enter"}
              </span>
            </kbd>
          </span>
        </div>
        <div className="flex-1">
          <Editor
            beforeMount={handleBeforeMount}
            defaultLanguage="yaml"
            height="100%"
            onChange={(val) => onChange(val ?? "")}
            onMount={handleEditorMount}
            options={EDITOR_OPTIONS}
            theme="vesper"
            value={rule.text}
          />
        </div>
      </div>
    </section>
  );
};
