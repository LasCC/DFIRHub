import {
  Check,
  Columns,
  FileCode2,
  Maximize2,
  Minimize2,
  Search,
  Settings2,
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

import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useIsMac } from "@/hooks/useIsMac";
import { useSearchShortcut } from "@/hooks/useSearchShortcut";
import {
  trackConverterInputRejected,
  trackSigmaRuleImported,
} from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import { readCorrelations } from "@/lib/sigma/correlation";
import { detectRuleInput } from "@/lib/sigma/input-kind";
import type { RuleInputKind } from "@/lib/sigma/input-kind";
import { describeRuleTelemetry } from "@/lib/sigma/logsource-requirements";
import { parseRule } from "@/lib/sigma/parse-rule";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";

import { AdvancedOptions } from "./AdvancedOptions";
import { ConverterInspector } from "./ConverterInspector";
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

// Names what the user pasted instead of a Sigma rule, for analytics.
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
  const { rule, setRule, settings, updateSettings, shareUrl } =
    useConverterSettings();
  const {
    selectedBackend,
    selectedPipeline,
    customPipelineYaml,
    selectedMulti,
    multiMode,
    autoConvert,
    backendOptions,
    correlationMethod,
    filterYml,
  } = settings;
  const { converter, pipelines, progress, stage, error, retry } =
    useSigmaEngine();
  const isReady = Boolean(converter);

  const [showSigmaSearch, setShowSigmaSearch] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isMac = useIsMac();
  const [justConverted, triggerJustConverted] = useCopyFeedback(1500);
  const [lineToReveal, setLineToReveal] = useState<LineRevealRequest | null>(
    null
  );
  const outputRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseRule(rule), [rule]);
  const telemetry = useMemo(() => describeRuleTelemetry(parsed), [parsed]);
  const ruleInput = useMemo(() => detectRuleInput(parsed), [parsed]);
  const isSigmaInput = ruleInput.kind === "sigma";
  const correlations = useMemo(
    () => (isSigmaInput ? readCorrelations(parsed) : null),
    [isSigmaInput, parsed]
  );
  const {
    convert,
    isConverting,
    results,
    exportConversions,
    hasTargets,
    backendOptionsError,
  } = useConversion(
    isSigmaInput ? converter : null,
    rule,
    correlations,
    settings
  );
  const { checks, engineDiagnostics, isChecking, retryChecks } = useRuleChecks(
    converter,
    isSigmaInput ? parsed : null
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

  const handleConvertClick = useCallback(async () => {
    if (await convert()) {
      triggerJustConverted();
    }
    if (window.matchMedia("(min-width: 1024px)").matches) {
      return;
    }
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    outputRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }, [convert, triggerJustConverted]);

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
  const canConvert =
    isReady &&
    !isConverting &&
    isSigmaInput &&
    hasTargets &&
    !backendOptionsError;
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
          input={ruleInput}
          onLoadExample={() => importRule(sigmaExamples[0].yaml, "example")}
          onReplaceRule={setRule}
          onSearchSigma={() => setShowSigmaSearch(true)}
          targetName={targetName}
        />
      );
    }
    let engineStatus = null;
    if (!isReady) {
      engineStatus = (
        <EngineStatus
          error={error}
          onRetry={retry}
          progress={progress}
          stage={stage}
        />
      );
    } else if (backendOptionsError) {
      engineStatus = (
        <p className="p-5 text-destructive text-sm" role="alert">
          {backendOptionsError}{" "}
          {!showAdvanced && (
            <button
              className="underline"
              onClick={() => setShowAdvanced(true)}
              type="button"
            >
              Edit backend options
            </button>
          )}
        </p>
      );
    }
    if (multiMode) {
      return (
        <DiffView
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
            availablePipelines={pipelines}
            telemetry={isSigmaInput ? telemetry : null}
            customPipelineYaml={customPipelineYaml}
            onCustomPipelineChange={(yaml) =>
              updateSettings({ customPipelineYaml: yaml })
            }
            onPipelineChange={(name) =>
              updateSettings({ selectedPipeline: name })
            }
            selectedPipeline={selectedPipeline}
          />
          <button
            aria-expanded={showAdvanced}
            aria-label="Advanced options"
            className="converter-icon inline-flex"
            onClick={() => setShowAdvanced((prev) => !prev)}
            title="Advanced options"
            type="button"
          >
            <Settings2 aria-hidden="true" size={17} />
          </button>
        </div>

        <div className="converter-actions">
          <button
            aria-label="Compare backends"
            aria-pressed={multiMode}
            className="converter-mode"
            onClick={toggleMultiMode}
            title="Compare queries for several targets"
            type="button"
          >
            <Columns aria-hidden="true" size={15} />
            Compare
          </button>
          {!autoConvert && (
            <button
              className="converter-submit"
              data-current={hasQueries}
              disabled={!canConvert}
              onClick={handleConvertClick}
              title={backendOptionsError ?? convertTitle}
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
                <kbd className="hidden text-xs lg:inline">
                  {isMac ? "⌘↵" : "Ctrl+↵"}
                </kbd>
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
            Auto-convert
          </button>
          <button
            aria-label={expandLabel}
            className="converter-icon hidden lg:inline-flex"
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
      {showAdvanced && (
        <AdvancedOptions
          backend={backendConfig}
          backendOptions={backendOptions}
          correlationMethod={correlationMethod}
          filterYml={filterYml}
          onBackendOptionsChange={(options) =>
            updateSettings({ backendOptions: options })
          }
          onCorrelationMethodChange={(method) =>
            updateSettings({ correlationMethod: method })
          }
          onFilterChange={(yaml) => updateSettings({ filterYml: yaml })}
        />
      )}

      <div className="converter-workspace">
        <div className="converter-panes">
          <section
            aria-labelledby="converter-heading"
            className="converter-input"
          >
            <div className="converter-pane-heading">
              <h2 id="converter-heading">
                <FileCode2 aria-hidden="true" size={17} />
                Sigma rule
              </h2>
              <div className="flex items-center gap-1">
                <button
                  aria-keyshortcuts="Control+Shift+K Meta+Shift+K"
                  aria-label="Search SigmaHQ rules"
                  className="converter-utility"
                  onClick={() => setShowSigmaSearch(true)}
                  title={`Search SigmaHQ rules (${isMac ? "⌘⇧K" : "Ctrl+Shift+K"})`}
                  type="button"
                >
                  <Search aria-hidden="true" size={15} />
                  <span>
                    <span className="hidden sm:inline">Search </span>SigmaHQ
                  </span>
                </button>
                <RuleImportMenu
                  onExampleSelect={(yaml) => importRule(yaml, "example")}
                />
              </div>
            </div>
            <SigmaEditor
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
          <div className="converter-output scroll-mt-20" ref={outputRef}>
            <div className="converter-results scrollbar-thin">
              {renderOutput()}
            </div>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        {showSigmaSearch && (
          <SigmaSearchDialog
            onOpenChange={setShowSigmaSearch}
            onSelect={(yaml) => {
              importRule(yaml, "sigmahq");
              setShowSigmaSearch(false);
            }}
            open={showSigmaSearch}
          />
        )}
      </Suspense>
    </div>
  );
};
