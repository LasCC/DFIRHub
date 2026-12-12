import { ArrowRight, Check, Columns, Search } from "lucide-react";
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
import {
  trackConverterBackendChanged,
  trackConverterInputRejected,
  trackConverterShareLink,
  trackSigmaRuleImported,
} from "@/lib/analytics";
import { getBackend } from "@/lib/sigma/backends";
import { readCorrelations } from "@/lib/sigma/correlation";
import { detectRuleInput } from "@/lib/sigma/input-kind";
import type { RuleInputKind } from "@/lib/sigma/input-kind";
import { parseRule } from "@/lib/sigma/parse-rule";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";

import { AdvancedOptions } from "./AdvancedOptions";
import { ConverterInspector } from "./ConverterInspector";
import { DiffView } from "./DiffView";
import { EngineStatus } from "./EngineStatus";
import { InputGuide } from "./InputGuide";
import { MoreActionsMenu } from "./MoreActionsMenu";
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
const ExportDialog = lazy(() =>
  import("./ExportDialog").then((m) => ({ default: m.ExportDialog }))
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

  const [showExport, setShowExport] = useState(false);
  const [showSigmaSearch, setShowSigmaSearch] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [shareCopied, triggerShareCopied] = useCopyFeedback();
  const isMac = useIsMac();
  // A manual convert often gives the same query (auto-convert already ran),
  // so confirm it ran; else the button looks dead and users click it again.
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
  const { convert, isConverting, results, exportConversions, hasTargets } =
    useConversion(
      isSigmaInput ? converter : null,
      rule,
      correlations,
      settings
    );
  const { checks, engineDiagnostics, isChecking } = useRuleChecks(
    converter,
    isSigmaInput ? parsed : null
  );

  // Keyboard shortcut: Cmd+Shift+K to open Sigma search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setShowSigmaSearch(true);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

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

  const handleManualConvert = useCallback(async () => {
    if (await convert()) {
      triggerJustConverted();
    }
  }, [convert, triggerJustConverted]);

  const handleConvertClick = useCallback(async () => {
    await handleManualConvert();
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
  }, [handleManualConvert]);

  function importRule(yaml: string, source: "example" | "sigmahq") {
    setRule(yaml);
    trackSigmaRuleImported(source);
  }

  async function handleShare() {
    await navigator.clipboard.writeText(shareUrl());
    trackConverterShareLink();
    triggerShareCopied();
  }

  const toggleMultiMode = () => updateSettings({ multiMode: !multiMode });
  const toggleAutoConvert = () => updateSettings({ autoConvert: !autoConvert });
  const menu = {
    canExport: exportConversions.size > 0,
    canShare: rule.trim().length > 0,
    onExport: () => setShowExport(true),
    onShare: handleShare,
    onToggleAdvanced: () => setShowAdvanced((prev) => !prev),
    shareCopied,
    showAdvanced,
  };

  const backendConfig = getBackend(selectedBackend);
  const targetName = multiMode
    ? `${selectedMulti.length} ${selectedMulti.length === 1 ? "target" : "targets"}`
    : (backendConfig?.name ?? selectedBackend);
  const canConvert = isReady && !isConverting && isSigmaInput && hasTargets;
  const convertLabel = isReady || error ? "Convert" : "Starting…";
  let convertButtonContent = (
    <>
      {convertLabel}
      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
    </>
  );
  if (isConverting) {
    convertButtonContent = <>Converting…</>;
  } else if (justConverted && hasTargets && results.size > 0) {
    convertButtonContent = (
      <>
        Converted
        <Check aria-hidden="true" className="h-3.5 w-3.5" />
      </>
    );
  }
  const convertTitle = isSigmaInput
    ? hasTargets
      ? `Convert the Sigma rule to ${targetName} (${isMac ? "⌘↵" : "Ctrl+Enter"})`
      : "Select at least one target to compare outputs"
    : "Paste a Sigma rule (YAML) to convert it";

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
    if (!isReady) {
      return (
        <EngineStatus
          error={error}
          onRetry={retry}
          progress={progress}
          stage={stage}
          targetName={multiMode ? targetName : `${targetName} query`}
        />
      );
    }
    if (multiMode) {
      return <DiffView isLoading={isConverting} results={results} />;
    }
    return (
      <OutputPanel
        backendId={selectedBackend}
        result={results.get(selectedBackend)}
        isLoading={isConverting}
      />
    );
  };

  return (
    <div className="converter">
      <div className="converter-controls">
        <div className="converter-settings">
          <TargetSelector
            correlationTypes={correlations?.types ?? []}
            targetName={targetName}
            multiSelect={multiMode}
            onMultiSelect={(ids) => updateSettings({ selectedMulti: ids })}
            onSelect={(backend) => {
              updateSettings({ selectedBackend: backend });
              trackConverterBackendChanged(backend);
            }}
            selected={selectedBackend}
            selectedMulti={selectedMulti}
          />
          <PipelineSelector
            availablePipelines={pipelines}
            customPipelineYaml={customPipelineYaml}
            onCustomPipelineChange={(yaml) =>
              updateSettings({ customPipelineYaml: yaml })
            }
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
            className="converter-mode hidden md:inline-flex"
            onClick={toggleMultiMode}
            title="Compare queries for several targets"
            type="button"
          >
            <Columns aria-hidden="true" size={15} />
            Compare
          </button>
          <button
            aria-label="Auto-convert while typing"
            aria-pressed={autoConvert}
            className="converter-mode hidden md:inline-flex"
            onClick={toggleAutoConvert}
            title="Convert automatically after every edit"
            type="button"
          >
            <span className="converter-switch" aria-hidden="true" />
            Auto-convert
          </button>
          <button
            className="converter-submit"
            disabled={!canConvert}
            onClick={handleConvertClick}
            title={convertTitle}
            type="button"
          >
            {convertButtonContent}
          </button>
          <div className="hidden md:block">
            <MoreActionsMenu {...menu} />
          </div>
          <div className="md:hidden">
            <MoreActionsMenu
              {...menu}
              modes={{
                autoConvert,
                multiMode,
                toggleAutoConvert,
                toggleMultiMode,
              }}
            />
          </div>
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
              <h2 id="converter-heading">Sigma rule</h2>
              <div className="flex items-center gap-1">
                <button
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
              onConvert={handleManualConvert}
              rule={parsed}
            />
          </section>
          <div className="converter-output scroll-mt-20" ref={outputRef}>
            {renderOutput()}
          </div>
        </div>
        <ConverterInspector
          checks={checks}
          isChecking={isChecking}
          isEngineReady={isReady}
          onRevealLine={handleRevealLine}
          rule={parsed}
          selectedPipeline={selectedPipeline}
        />
      </div>

      <Suspense fallback={null}>
        {showExport && (
          <ExportDialog
            conversions={exportConversions}
            onClose={() => setShowExport(false)}
            rule={parsed}
          />
        )}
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
