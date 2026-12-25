import { useEffect, useState } from "react";

import { trackSigmaRuleImported } from "@/lib/analytics";
import {
  DEFAULT_BACKEND_ID,
  getBackend,
  toAvailableBackendId,
} from "@/lib/sigma/backends";
import { sharedPipelines, targetPipelines } from "@/lib/sigma/pipelines";
import { decodeShareState, encodeShareState } from "@/lib/sigma/share";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";
import type { ExampleConversion } from "@/lib/sigma/targetPages";

const STORAGE_KEY = "dfirhub-converter-settings";

export interface ConverterSettings {
  selectedBackend: string;
  selectedPipeline: string;
  multiMode: boolean;
  selectedMulti: string[];
  autoConvert: boolean;
}

const DEFAULT_SETTINGS: ConverterSettings = {
  autoConvert: true,
  multiMode: false,
  selectedBackend: DEFAULT_BACKEND_ID,
  selectedMulti: [DEFAULT_BACKEND_ID, "kusto"],
  selectedPipeline: "windows-audit",
};

// An empty comparison is intentional. Unknown targets in older links use the saved defaults.
function availableTargets(value: unknown) {
  if (!Array.isArray(value)) {
    return;
  }
  const targets = [
    ...new Set(
      value.filter(
        (id): id is string => typeof id === "string" && Boolean(getBackend(id))
      )
    ),
  ];
  return targets.length || !value.length ? targets : undefined;
}

function loadSettings(): ConverterSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const saved: Partial<ConverterSettings> = JSON.parse(stored);
      return {
        autoConvert:
          typeof saved.autoConvert === "boolean"
            ? saved.autoConvert
            : DEFAULT_SETTINGS.autoConvert,
        multiMode:
          typeof saved.multiMode === "boolean"
            ? saved.multiMode
            : DEFAULT_SETTINGS.multiMode,
        selectedBackend: toAvailableBackendId(saved.selectedBackend ?? ""),
        selectedMulti:
          availableTargets(saved.selectedMulti) ??
          DEFAULT_SETTINGS.selectedMulti,
        selectedPipeline:
          typeof saved.selectedPipeline === "string"
            ? saved.selectedPipeline
            : DEFAULT_SETTINGS.selectedPipeline,
      };
    }
  } catch {
    return DEFAULT_SETTINGS;
  }
  return DEFAULT_SETTINGS;
}

function initialSession(target?: ExampleConversion) {
  const saved = loadSettings();
  // A target page opens on its own target. Other saved choices still apply.
  const settings = target
    ? {
        ...saved,
        multiMode: false,
        selectedBackend: target.backend,
        selectedPipeline: target.pipeline ?? "",
      }
    : saved;
  const encoded = new URLSearchParams(window.location.hash.slice(1)).get("s");
  const shared = encoded && decodeShareState(encoded);
  if (!shared) {
    return { rule: sigmaExamples[0].yaml, settings, shared: false };
  }
  const targets = availableTargets(shared.targets);
  return {
    rule: shared.rule,
    settings: {
      ...settings,
      multiMode: Boolean(targets),
      selectedMulti: targets ?? settings.selectedMulti,
      selectedBackend: toAvailableBackendId(shared.backend),
      selectedPipeline:
        typeof shared.pipeline === "string" ? shared.pipeline : "",
    },
    shared: true,
  };
}

function optionsFor(settings: ConverterSettings) {
  return targetPipelines(
    settings.multiMode ? settings.selectedMulti : [settings.selectedBackend]
  );
}

function normalize(settings: ConverterSettings) {
  const { selectedPipeline } = settings;
  return !selectedPipeline ||
    sharedPipelines.includes(selectedPipeline) ||
    Object.hasOwn(optionsFor(settings), selectedPipeline)
    ? settings
    : { ...settings, selectedPipeline: "" };
}

export function useConverterSettings(target?: ExampleConversion) {
  const [session, setSession] = useState(() => {
    const initial = initialSession(target);
    return { ...initial, settings: normalize(initial.settings) };
  });
  const { rule, shared, settings } = session;
  const providerPipelines = optionsFor(settings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // The session remains usable when storage is disabled.
    }
  }, [settings]);

  useEffect(() => {
    if (shared) {
      window.history.replaceState(null, "", window.location.pathname);
      trackSigmaRuleImported("share");
    }
  }, [shared]);

  function updateSettings(changes: Partial<ConverterSettings>) {
    setSession((current) => ({
      ...current,
      settings: normalize({ ...current.settings, ...changes }),
    }));
  }

  function setRule(text: string) {
    setSession((current) => ({ ...current, rule: text }));
  }

  function shareUrl() {
    const encoded = encodeShareState({
      backend: settings.selectedBackend,
      targets: settings.multiMode ? settings.selectedMulti : undefined,
      pipeline: settings.selectedPipeline || undefined,
      rule,
    });
    return `${window.location.origin}${window.location.pathname}#s=${encoded}`;
  }

  return {
    rule,
    setRule,
    settings,
    updateSettings,
    shareUrl,
    providerPipelines,
  };
}
