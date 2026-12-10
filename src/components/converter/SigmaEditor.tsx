import Editor from "@monaco-editor/react";
import { Command, CornerDownLeft } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { detectMacPlatform, useIsMac } from "@/hooks/useIsMac";
import { trackSigmaRuleImported } from "@/lib/analytics";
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
  value: string;
  onChange: (value: string) => void;
  onConvert?: () => void;
  engineDiagnostics?: SigmaDiagnostic[] | null;
  lineToReveal?: LineRevealRequest | null;
}

export interface LineRevealRequest {
  line: number;
  requestId: number;
}

const PASTE_COMMAND_ID = "editor.action.clipboardPasteAction";

// biome-ignore lint/suspicious/noExplicitAny: Monaco types are complex
async function pasteFromClipboard(editor: any) {
  editor.focus();
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      editor.trigger("contextmenu", "paste", { text });
    }
  } catch {
    const shortcut = detectMacPlatform() ? "⌘V" : "Ctrl+V";
    editor
      .getContribution("editor.contrib.messageController")
      ?.showMessage(
        `The browser blocked clipboard access. Press ${shortcut} to paste.`,
        editor.getPosition()
      );
  }
}

// biome-ignore lint/suspicious/noExplicitAny: Monaco types are complex
function toMonacoMarkers(monaco: any, diagnostics: SigmaDiagnostic[]) {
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

export function SigmaEditor({
  value,
  onChange,
  onConvert,
  engineDiagnostics,
  lineToReveal,
}: SigmaEditorProps) {
  const onConvertRef = useRef(onConvert);
  onConvertRef.current = onConvert;
  const engineDiagnosticsRef = useRef(engineDiagnostics);
  engineDiagnosticsRef.current = engineDiagnostics;

  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  // biome-ignore lint/suspicious/noExplicitAny: Monaco types are complex
  const monacoRef = useRef<any>(null);
  const pasteCommandRef = useRef<{ dispose: () => void } | null>(null);
  const isMac = useIsMac();

  useEffect(() => () => pasteCommandRef.current?.dispose(), []);
  // biome-ignore lint/suspicious/noExplicitAny: Monaco types are complex
  const editorRef = useRef<any>(null);
  // biome-ignore lint/suspicious/noExplicitAny: setTimeout type varies between Node/browser
  const validationTimer = useRef<any>(null);

  const runValidation = useCallback((content: string) => {
    const monaco = monacoRef.current;
    const editor = editorRef.current;
    if (!(monaco && editor)) {
      return;
    }

    const model = editor.getModel();
    if (!model) {
      return;
    }

    const engineDiagnosticsNow = engineDiagnosticsRef.current;
    const diagnostics = engineDiagnosticsNow
      ? validateYamlSyntax(content)
      : validateSigmaRule(content);
    monaco.editor.setModelMarkers(
      model,
      "sigma-validation",
      toMonacoMarkers(monaco, diagnostics)
    );
    monaco.editor.setModelMarkers(
      model,
      "pysigma-validation",
      toMonacoMarkers(monaco, engineDiagnosticsNow ?? [])
    );
  }, []);

  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (model) {
      runValidation(model.getValue());
    }
  }, [engineDiagnostics, runValidation]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!(editor && lineToReveal)) {
      return;
    }
    editor.revealLineInCenter(lineToReveal.line);
    editor.setPosition({ column: 1, lineNumber: lineToReveal.line });
    editor.focus();
  }, [lineToReveal]);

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
        /\.ya?ml$/i.test(f.name)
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

  const handleBeforeMount = useCallback((monaco: any) => {
    monacoRef.current = monaco;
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

  const handleEditorMount = useCallback(
    (editor: any) => {
      editorRef.current = editor;

      // Monaco's context-menu Paste only runs while the editor text has
      // focus, but the open menu takes focus, so it did nothing. The newest
      // registration of a command id wins, so this replaces it.
      pasteCommandRef.current?.dispose();
      pasteCommandRef.current = monacoRef.current?.editor.registerCommand(
        PASTE_COMMAND_ID,
        () => pasteFromClipboard(editor)
      );

      editor.addAction({
        id: "convert-sigma-rule",
        label: "Convert Sigma Rule",
        keybindings: [2048 | 3],
        run: () => {
          onConvertRef.current?.();
        },
      });

      // Initial validation
      runValidation(editor.getValue());

      // Validate on content change with debounce
      editor.onDidChangeModelContent(() => {
        clearTimeout(validationTimer.current);
        validationTimer.current = setTimeout(() => {
          runValidation(editor.getValue());
        }, 300);
      });
    },
    [runValidation]
  );

  return (
    <div
      className="relative flex h-full flex-col bg-editor"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      role="region"
      aria-label="Sigma rule editor with file drop support"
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
          value={value}
        />
      </div>
    </div>
  );
}
