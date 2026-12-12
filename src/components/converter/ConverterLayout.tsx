import { ArrowRight, Check, Columns, Search, Zap } from "lucide-react";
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

import { Panel } from "../ui/Panel";
import { AdvancedOptions } from "./AdvancedOptions";
import { ConverterInspector } from "./ConverterInspector";
import { DiffView } from "./DiffView";
import { EngineStatus } from "./EngineStatus";
import { ExportDialog } from "./ExportDialog";
import { InputGuide } from "./InputGuide";
import { MoreActionsMenu } from "./MoreActionsMenu";
import { OutputPanel } from "./OutputPanel";
import { PipelineSelector } from "./PipelineSelector";
import { RuleImportMenu } from "./RuleImportMenu";

const SigmaEditor = lazy(() =>
  import("./SigmaEditor").then((m) => ({ default: m.SigmaEditor }))
);

import type { LineRevealRequest } from "./SigmaEditor";
import { SigmaSearchDialog } from "./SigmaSearchDialog";
import { TargetSelector } from "./TargetSelector";
import { useConversion } from "./useConversion";
import { useConverterSettings } from "./useConverterSettings";
import { useRuleChecks } from "./useRuleChecks";
import { useSigmaEngine } from "./useSigmaEngine";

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
  const { converter, pipelines, progress, error, retry } = useSigmaEngine();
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

  const handleMobileConvert = useCallback(async () => {
    await handleManualConvert();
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
  const convertLabel = isReady ? "Convert" : "Loading engine…";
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
      return <EngineStatus error={error} onRetry={retry} progress={progress} />;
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
    <div className="relative space-y-4">
      <Panel
        actions={
          <div className="hidden items-center gap-2 md:flex">
            <button
              className="panel-action panel-action-primary focus-ring active:scale-[0.98]"
              disabled={!canConvert}
              onClick={handleManualConvert}
              title={convertTitle}
              type="button"
            >
              {convertButtonContent}
            </button>
            <MoreActionsMenu {...menu} />
          </div>
        }
        headingId="converter-heading"
        title={
          <span className="flex items-center gap-1.5">
            Sigma rule
            <ArrowRight
              aria-hidden="true"
              className="h-3.5 w-3.5 text-muted-foreground"
            />
            {targetName} query
          </span>
        }
        toolbar={
          <>
            <div className="flex w-full flex-wrap items-center gap-2">
              <button
                className="focus-ring flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-overlay/[0.06] bg-overlay/[0.02] px-2.5 text-muted-foreground text-sm transition-colors hover:border-overlay/[0.12] hover:text-foreground active:scale-[0.98]"
                onClick={() => setShowSigmaSearch(true)}
                title={`Search the SigmaHQ rule repository (${isMac ? "⌘⇧K" : "Ctrl+Shift+K"})`}
                type="button"
              >
                <Search aria-hidden="true" className="h-3.5 w-3.5" />
                Search SigmaHQ rules
              </button>

              <RuleImportMenu
                onExampleSelect={(yaml) => importRule(yaml, "example")}
              />

              <div
                aria-hidden="true"
                className="mx-1 h-5 w-px shrink-0 bg-border"
              />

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

              <div className="hidden flex-1 md:block" />

              <button
                aria-label="Compare backends"
                aria-pressed={multiMode}
                className={`hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors active:scale-[0.98] focus-ring md:flex ${
                  multiMode
                    ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
                    : "border-overlay/[0.06] bg-overlay/[0.02] text-muted-foreground hover:border-overlay/[0.12] hover:text-foreground"
                }`}
                onClick={toggleMultiMode}
                title="Compare outputs from several backends side by side"
                type="button"
              >
                <Columns aria-hidden="true" className="h-3.5 w-3.5" />
                Compare
              </button>

              <button
                aria-label="Auto-convert while typing"
                aria-pressed={autoConvert}
                className={`hidden h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm transition-colors active:scale-[0.98] focus-ring md:flex ${
                  autoConvert
                    ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
                    : "border-overlay/[0.06] bg-overlay/[0.02] text-muted-foreground hover:border-overlay/[0.12] hover:text-foreground"
                }`}
                onClick={toggleAutoConvert}
                title="Convert automatically after every edit"
                type="button"
              >
                <Zap aria-hidden="true" className="h-3.5 w-3.5" />
                Auto-convert
              </button>
            </div>

            <div className="flex w-full items-center gap-2 md:hidden">
              <button
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-medium text-primary-foreground text-sm transition-colors hover:bg-primary/90 active:scale-[0.98] disabled:opacity-50"
                disabled={!canConvert}
                onClick={handleMobileConvert}
                title={convertTitle}
                type="button"
              >
                {convertButtonContent}
              </button>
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
          </>
        }
      >
        {showAdvanced && (
          <div className="border-border border-b p-3">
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
          </div>
        )}

        <div className="grid min-h-[520px] grid-cols-1 lg:grid-cols-2">
          <div className="border-overlay/[0.06] border-b lg:border-r lg:border-b-0">
            <Suspense
              fallback={
                <div className="flex h-full min-h-[400px] items-center justify-center text-muted-foreground text-sm">
                  Loading editor…
                </div>
              }
            >
              <SigmaEditor
                engineDiagnostics={engineDiagnostics}
                lineToReveal={lineToReveal}
                onChange={setRule}
                onConvert={handleManualConvert}
                rule={parsed}
              />
            </Suspense>
          </div>
          <div className="scroll-mt-20" ref={outputRef}>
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
      </Panel>

      {/* Export Dialog */}
      {showExport && (
        <ExportDialog
          conversions={exportConversions}
          onClose={() => setShowExport(false)}
          rule={parsed}
        />
      )}

      {/* Sigma Search Dialog */}
      <SigmaSearchDialog
        onOpenChange={setShowSigmaSearch}
        onSelect={(yaml) => {
          importRule(yaml, "sigmahq");
          setShowSigmaSearch(false);
        }}
        open={showSigmaSearch}
      />
    </div>
  );
};
