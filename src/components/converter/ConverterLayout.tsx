import {
  ArrowDown,
  Check,
  Columns,
  CornerDownLeft,
  Maximize2,
  Minimize2,
  Search,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useSearchShortcut } from "@/components/layout/useSearchShortcut";
import { ShortcutModifier } from "@/components/ui/ShortcutModifier";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useIsMac } from "@/hooks/useIsMac";
import {
  trackConverterInputRejected,
  trackSigmaRuleImported,
} from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import { readCorrelations } from "@/lib/sigma/correlation";
import { detectRuleInput } from "@/lib/sigma/input-kind";
import type { RuleInputKind } from "@/lib/sigma/input-kind";
import { parseRule } from "@/lib/sigma/parse-rule";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";
import { PYSIGMA_VERSIONS } from "@/lib/sigma/worker/pyodide-packages";

import { ConverterInspector } from "./ConverterInspector";
import { ConverterPanes } from "./ConverterPanes";
import { DiffView } from "./DiffView";
import { EngineStatus } from "./EngineStatus";
import { ExportDialog } from "./ExportDialog";
import { InputGuide } from "./InputGuide";
import { OutputPanel } from "./OutputPanel";
import { PipelineSelector } from "./PipelineSelector";
import { RuleImportMenu } from "./RuleImportMenu";
import { SigmaEditor } from "./SigmaEditor";
import type { LineRevealRequest } from "./SigmaEditor";
import { TargetSelector } from "./TargetSelector";
import { useConversion } from "./useConversion";
import { useConverterSettings } from "./useConverterSettings";
import { useRuleChecks } from "./useRuleChecks";
import { useSigmaEngine } from "./useSigmaEngine";

const SigmaSearchDialog = lazy(() =>
  import("./SigmaSearchDialog").then((m) => ({ default: m.SigmaSearchDialog }))
);

const INPUT_REJECTED_TRACK_DELAY_MS = 1500;

function rejectedInputName(input: RuleInputKind): string | null {
  if (input.kind === "query") {
    return input.language;
  }
  if (input.kind === "rule") {
    return input.format;
  }
  if (input.kind === "indentation") {
    return "sigma-lost-indentation";
  }
  return input.kind === "unknown" ? "unknown" : null;
}

export const ConverterLayout = () => {
  const {
    rule,
    fromMonaco,
    setRule,
    settings,
    updateSettings,
    shareUrl,
    providerPipelines,
  } = useConverterSettings();
  const {
    selectedBackend,
    selectedPipeline,
    selectedMulti,
    multiMode,
    autoConvert,
  } = settings;
  const targets = multiMode ? selectedMulti : [selectedBackend];
  const runtime = getBackend(targets[0] ?? selectedBackend)?.runtime ?? "v2";
  const { converter, pipelines, progress, stage, error, retry } =
    useSigmaEngine(runtime);
  const isReady = Boolean(converter);

  const [showSigmaSearch, setShowSigmaSearch] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isMac = useIsMac();
  const [justConverted, triggerJustConverted] = useCopyFeedback(1500);
  const [lineToReveal, setLineToReveal] = useState<LineRevealRequest | null>(
    null
  );
  const outputRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseRule(rule), [rule]);
  const ruleInput = useMemo(() => detectRuleInput(parsed), [parsed]);
  const isSigmaInput = ruleInput.kind === "sigma";
  const correlations = useMemo(
    () => (isSigmaInput ? readCorrelations(parsed) : null),
    [isSigmaInput, parsed]
  );
  const {
    convert,
    isConverting,
    isInitialConversion,
    results,
    exportConversions,
    hasTargets,
  } = useConversion(
    isSigmaInput ? converter : null,
    rule,
    correlations,
    settings
  );
  const { checks, engineDiagnostics, isChecking, retryChecks } = useRuleChecks(
    converter,
    isSigmaInput ? parsed : null,
    runtime
  );

  useSearchShortcut({
    open: showSigmaSearch,
    onOpenChange: setShowSigmaSearch,
    shiftKey: true,
  });

  // Record pasted queries (KQL, SPL...) so we can see what people expect.
  const rejectedLanguage = rejectedInputName(ruleInput);
  useEffect(() => {
    if (!rejectedLanguage) {
      return;
    }
    const timer = setTimeout(
      () => trackConverterInputRejected(rejectedLanguage),
      INPUT_REJECTED_TRACK_DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [rejectedLanguage]);

  const handleRevealLine = useCallback((line: number) => {
    setLineToReveal((previous) => ({
      line,
      requestId: (previous?.requestId ?? 0) + 1,
    }));
  }, []);

  const revealOutput = useCallback(() => {
    const output = outputRef.current;
    const divider = output?.parentElement?.querySelector(".converter-divider");
    if (!output || divider?.checkVisibility()) {
      return;
    }
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    output.focus({ preventScroll: true });
    output.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  const handleConvertClick = useCallback(async () => {
    if (await convert()) {
      triggerJustConverted();
    }
    revealOutput();
  }, [convert, triggerJustConverted, revealOutput]);

  function importRule(yaml: string, source: "example" | "sigmahq") {
    setRule(yaml);
    trackSigmaRuleImported(source);
  }

  function toggleMultiMode() {
    if (multiMode) {
      updateSettings({ multiMode: false });
      return;
    }
    updateSettings({
      multiMode: true,
      selectedMulti: [
        selectedBackend,
        ...selectedMulti.filter((id) => id !== selectedBackend),
      ],
    });
  }

  const backendConfig = getBackend(selectedBackend);
  const targetName = multiMode
    ? `${selectedMulti.length} ${selectedMulti.length === 1 ? "target" : "targets"}`
    : (backendConfig?.name ?? selectedBackend);
  const outputContext = {
    rule: parsed,
    onRevealLine: handleRevealLine,
    onRetry: handleConvertClick,
  };
  const flowTarget = targets.length === 1 ? targets[0] : undefined;
  const canConvert = isReady && !isConverting && isSigmaInput && hasTargets;
  const hasQueries =
    results.size > 0 && results.size === exportConversions.size;
  const converted = justConverted && hasQueries;
  const expandLabel = expanded ? "Restore workspace" : "Expand workspace";
  const convertTitle = isSigmaInput
    ? hasTargets
      ? `Convert the Sigma rule to ${targetName} (${isMac ? "⌘↵" : "Ctrl+Enter"})`
      : "Select at least one target to compare outputs"
    : "Paste a Sigma rule (YAML) to convert it";

  const exportMenu = (
    <ExportDialog
      conversions={exportConversions}
      rule={parsed}
      shareUrl={shareUrl}
    />
  );

  const renderOutput = () => {
    if (ruleInput.kind !== "sigma") {
      return (
        <InputGuide
          target={flowTarget}
          input={ruleInput}
          onLoadExample={() => importRule(sigmaExamples[0].yaml, "example")}
          onReplaceRule={setRule}
          onSearchSigma={() => setShowSigmaSearch(true)}
        />
      );
    }
    let engineStatus = null;
    if (!isReady || isInitialConversion) {
      engineStatus = (
        <EngineStatus
          converting={isInitialConversion}
          target={flowTarget}
          version={PYSIGMA_VERSIONS[runtime]}
          error={error}
          onRetry={retry}
          progress={progress}
          stage={stage}
        />
      );
    }
    if (multiMode) {
      return (
        <DiffView
          context={outputContext}
          engineStatus={engineStatus}
          exportMenu={exportMenu}
          targets={selectedMulti}
          isLoading={isConverting}
          results={results}
        />
      );
    }
    return (
      <OutputPanel
        context={outputContext}
        engineStatus={engineStatus}
        exportMenu={exportMenu}
        backendId={selectedBackend}
        result={results.get(selectedBackend)}
        isLoading={isConverting}
      />
    );
  };

  return (
    <div className="converter" data-expanded={expanded}>
      <div className="converter-controls">
        <div className="converter-settings">
          <TargetSelector
            correlationTypes={correlations?.types ?? []}
            targetName={targetName}
            multiSelect={multiMode}
            onMultiSelect={(ids) => updateSettings({ selectedMulti: ids })}
            onSelect={(backend) => {
              updateSettings({ selectedBackend: backend });
            }}
            selected={selectedBackend}
            selectedMulti={selectedMulti}
          />
          <PipelineSelector
            targets={targets}
            availablePipelines={pipelines}
            providerPipelines={providerPipelines}
            onPipelineChange={(name) =>
              updateSettings({ selectedPipeline: name })
            }
            selectedPipeline={selectedPipeline}
          />
        </div>

        <div className="converter-actions">
          <button
            aria-label="Compare backends"
            aria-pressed={multiMode}
            className="converter-mode converter-compare"
            onClick={toggleMultiMode}
            title="Compare queries for several targets"
            type="button"
          >
            <Columns aria-hidden="true" size={15} />
            Compare
          </button>
          {!autoConvert && (
            <button
              aria-keyshortcuts="Control+Enter Meta+Enter"
              className="converter-submit"
              data-current={hasQueries}
              disabled={!canConvert}
              onClick={handleConvertClick}
              title={convertTitle}
              type="button"
            >
              {isConverting
                ? "Converting…"
                : converted
                  ? "Converted"
                  : "Convert"}
              {converted ? (
                <Check aria-hidden="true" size={15} />
              ) : (
                !isConverting && (
                  <kbd
                    aria-hidden="true"
                    className="inline-flex items-center gap-1 font-sans font-semibold text-xs"
                  >
                    <ShortcutModifier />
                    <CornerDownLeft size={13} strokeWidth={2.25} />
                  </kbd>
                )
              )}
            </button>
          )}
          <button
            aria-label="Auto-convert while typing"
            aria-pressed={autoConvert}
            className="converter-mode"
            onClick={() => updateSettings({ autoConvert: !autoConvert })}
            title="Convert automatically after every edit"
            type="button"
          >
            <span className="converter-switch" aria-hidden="true" />
            <span>
              Auto<span className="converter-auto-label">-convert</span>
            </span>
          </button>
          {autoConvert && (
            <button
              type="button"
              className="converter-jump"
              onClick={revealOutput}
            >
              Output <ArrowDown aria-hidden="true" size={14} />
            </button>
          )}
          <button
            aria-label={expandLabel}
            className="converter-icon"
            onClick={() => setExpanded((prev) => !prev)}
            title={expandLabel}
            type="button"
          >
            {expanded ? (
              <Minimize2 aria-hidden="true" size={16} />
            ) : (
              <Maximize2 aria-hidden="true" size={16} />
            )}
          </button>
        </div>
      </div>

      <ConverterPanes
        input={
          <section
            id="converter-input"
            aria-labelledby="converter-heading"
            className="converter-input"
          >
            <div className="converter-pane-heading">
              <h2 id="converter-heading">
                <img
                  alt=""
                  height={21}
                  src="/sources/document.svg"
                  width={18}
                />
                Sigma rule
              </h2>
              <div className="flex items-center gap-1">
                <button
                  aria-keyshortcuts="Control+Shift+K Meta+Shift+K"
                  aria-label="Search SigmaHQ rules"
                  className="converter-utility converter-search-rules"
                  onClick={() => setShowSigmaSearch(true)}
                  title={`Search SigmaHQ rules (${isMac ? "Command + Shift + K" : "Ctrl + Shift + K"})`}
                  type="button"
                >
                  <Search aria-hidden="true" size={16} strokeWidth={2.2} />
                  <span>
                    <span className="converter-action-label">Search </span>
                    SigmaHQ
                  </span>
                </button>
                <RuleImportMenu
                  onExampleSelect={(yaml) => importRule(yaml, "example")}
                />
              </div>
            </div>
            <SigmaEditor
              fromMonaco={fromMonaco}
              engineDiagnostics={engineDiagnostics}
              lineToReveal={lineToReveal}
              onChange={setRule}
              onConvert={handleConvertClick}
              rule={parsed}
            />
            <ConverterInspector
              checks={checks}
              isChecking={isChecking}
              engineState={isReady ? "ready" : error ? "failed" : "loading"}
              onRetryChecks={retryChecks}
              onRevealLine={handleRevealLine}
              rule={parsed}
            />
          </section>
        }
        output={
          <div
            className="converter-output scroll-mt-20"
            ref={outputRef}
            tabIndex={-1}
          >
            <div className="converter-results scrollbar-thin">
              {renderOutput()}
            </div>
          </div>
        }
      />

      <Suspense fallback={null}>
        {showSigmaSearch && (
          <SigmaSearchDialog
            onOpenChange={setShowSigmaSearch}
            onSelect={(yaml) => {
              importRule(yaml, "sigmahq");
              setShowSigmaSearch(false);
            }}
          />
        )}
      </Suspense>
    </div>
  );
};
