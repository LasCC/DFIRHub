import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import {
  trackBuilderCopy,
  trackBuilderDownload,
  trackBuilderPreset,
  trackBuilderShare,
} from "@/lib/analytics";

import { createCatalog, matchesPreset } from "../../lib/builder/collection";
import type {
  BuilderState,
  ResolvedPreset,
} from "../../lib/builder/collection";
import { OUTPUT_DETAILS } from "../../lib/builder/config";
import type {
  BuilderModule,
  BuilderTarget,
  KapeConfig,
} from "../../lib/builder/config";
import { validateKapeConfig } from "../../lib/builder/kapeCommand";
import { buildOutput } from "../../lib/builder/output";
import {
  builderHref,
  configFromSearchParams,
} from "../../lib/builder/urlState";
import { ChecklistPicker } from "./ChecklistPicker";
import type { ChecklistItem } from "./ChecklistPicker";
import { CollectionPreview } from "./CollectionPreview";
import { OptionsPanel } from "./OptionsPanel";
import { OutputPanel } from "./OutputPanel";
import { PresetPanel } from "./PresetPanel";

interface ScriptBuilderProps {
  targets: BuilderTarget[];
  modules: BuilderModule[];
}

function toTargetItem(target: BuilderTarget): ChecklistItem {
  return {
    badge: target.isCompound ? "Collection" : undefined,
    description: target.description,
    group: target.category,
    id: target.slug,
    label: target.name,
    meta: target.isCompound
      ? `${target.childSlugs.length} targets`
      : `${target.entries.length} ${target.entries.length === 1 ? "path" : "paths"}`,
  };
}

function toModuleItem(module: BuilderModule): ChecklistItem {
  return {
    badge: module.isCompound ? "Collection" : undefined,
    description: module.description,
    group: module.folder,
    id: module.name,
    label: module.name,
    meta: module.isCompound
      ? `${module.referencedModules.length} modules`
      : module.exportFormats.join(", "),
  };
}

const unsubscribe = () => null;
const subscribeToNothing = () => unsubscribe;
const readSearch = () => window.location.search;

function useBuilderState(catalog: ReturnType<typeof createCatalog>) {
  const search = useSyncExternalStore(
    subscribeToNothing,
    readSearch,
    () => null
  );
  const [draft, setDraft] = useState<BuilderState>();
  const selection = useMemo(
    () =>
      draft ??
      catalog.restore(
        configFromSearchParams(new URLSearchParams(search ?? ""))
      ),
    [catalog, draft, search]
  );
  const { leafModules, exportFormats } = useMemo(
    () => catalog.processing(selection.modules),
    [catalog, selection.modules]
  );
  const state = useMemo(
    () =>
      selection.exportFormat && !exportFormats.includes(selection.exportFormat)
        ? { ...selection, exportFormat: "" }
        : selection,
    [selection, exportFormats]
  );
  const pathname = search === null ? undefined : window.location.pathname;
  const href = useMemo(() => {
    const { targetSlugs, ...options } = state;
    return builderHref({ ...options, targets: targetSlugs }, pathname);
  }, [state, pathname]);

  useEffect(() => {
    if (pathname) {
      window.history.replaceState(window.history.state, "", href);
    }
  }, [href, pathname]);

  const updateConfig = (patch: Partial<BuilderState>) => {
    setDraft({ ...state, ...patch });
  };
  return { state, href, updateConfig, leafModules, exportFormats };
}

export const ScriptBuilder = ({ targets, modules }: ScriptBuilderProps) => {
  const catalog = useMemo(
    () => createCatalog(targets, modules),
    [targets, modules]
  );
  const { state, href, updateConfig, leafModules, exportFormats } =
    useBuilderState(catalog);
  const [copied, triggerCopied] = useCopyFeedback();
  const [linkCopied, triggerLinkCopied] = useCopyFeedback();

  const targetItems = useMemo(() => targets.map(toTargetItem), [targets]);
  const moduleItems = useMemo(() => modules.map(toModuleItem), [modules]);

  const collection = useMemo(
    () => catalog.collection(state.targetSlugs),
    [state.targetSlugs, catalog]
  );
  const config = useMemo<KapeConfig>(() => {
    const { targetSlugs: _slugs, ...options } = state;
    return { ...options, targets: collection.kapeNames };
  }, [state, collection]);
  const issues = useMemo(() => validateKapeConfig(config), [config]);
  const output = useMemo(
    () => buildOutput(config, collection.scriptTarget),
    [config, collection]
  );
  const activePreset = catalog.presets.find((preset) =>
    matchesPreset(preset, state)
  );

  const applyPreset = (preset: ResolvedPreset) => {
    updateConfig({
      modules: preset.modules,
      msource: preset.moduleSource ?? "",
      targetSlugs: preset.targetSlugs,
    });
    trackBuilderPreset(preset.id);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      trackBuilderCopy(config.format, state.targetSlugs.length);
      triggerCopied();
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  const handleShare = async () => {
    const url = window.location.origin + href;
    try {
      await navigator.clipboard.writeText(url);
      trackBuilderShare(state.targetSlugs.length, config.modules.length);
      triggerLinkCopied();
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([output], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = OUTPUT_DETAILS[config.format].fileName;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    trackBuilderDownload(config.format, state.targetSlugs.length);
  };

  return (
    <div className="space-y-5">
      <PresetPanel
        activePreset={activePreset}
        hasSelection={state.targetSlugs.length > 0 || config.modules.length > 0}
        onApply={applyPreset}
        presets={catalog.presets}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <ChecklistPicker
          headingId="targets-heading"
          items={targetItems}
          onChange={(selected) => updateConfig({ targetSlugs: selected })}
          searchLabel="Search targets"
          selected={state.targetSlugs}
          subtitle="Files KAPE copies"
          title="Targets"
        />
        <ChecklistPicker
          headingId="modules-heading"
          items={moduleItems}
          onChange={(selected) => updateConfig({ modules: selected })}
          searchLabel="Search modules"
          selected={config.modules}
          subtitle="Tools KAPE runs"
          title="Modules"
        />
      </div>

      <CollectionPreview
        leafModules={leafModules}
        selectedModuleCount={config.modules.length}
        rows={collection.rows}
        summary={collection.summary}
      />

      <OptionsPanel
        config={config}
        exportFormats={exportFormats}
        onChange={updateConfig}
      />

      <OutputPanel
        copied={copied}
        format={config.format}
        issues={issues}
        linkCopied={linkCopied}
        lockedPaths={collection.summary.lockedPaths}
        moduleCount={config.modules.length}
        onCopy={handleCopy}
        onDownload={handleDownload}
        onFormatChange={(format) => updateConfig({ format })}
        onShare={handleShare}
        output={output}
      />
    </div>
  );
};
