import { useEffect, useState } from "react";

import { trackSigmaRuleImported } from "@/lib/analytics";
import { readBackendOptions } from "@/lib/sigma/backend-options";
import type { BackendOption } from "@/lib/sigma/backend-options";
import {
  DEFAULT_BACKEND_ID,
  getBackend,
  toAvailableBackendId,
} from "@/lib/sigma/backends";
import { decodeShareState, encodeShareState } from "@/lib/sigma/share";
import { sigmaExamples } from "@/lib/sigma/sigma-examples";

const STORAGE_KEY = "dfirhub-converter-settings";

export interface ConverterSettings {
  selectedBackend: string;
  selectedPipeline: string;
  customPipelineYaml: string;
  multiMode: boolean;
  selectedMulti: string[];
  autoConvert: boolean;
  filterYml: string;
  correlationMethod: string;
  backendOptions: BackendOption[];
}

const DEFAULT_SETTINGS: ConverterSettings = {
  autoConvert: true,
  backendOptions: [],
  correlationMethod: "",
  customPipelineYaml: "",
  filterYml: "",
  multiMode: false,
  selectedBackend: DEFAULT_BACKEND_ID,
  selectedMulti: [DEFAULT_BACKEND_ID, "kusto"],
  selectedPipeline: "windows-audit",
};

function loadSettings(): ConverterSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const settings: ConverterSettings = {
        ...DEFAULT_SETTINGS,
        ...JSON.parse(stored),
      };
      return {
        ...settings,
        backendOptions: readBackendOptions(settings.backendOptions),
        selectedBackend: toAvailableBackendId(settings.selectedBackend),
        selectedMulti: settings.selectedMulti.filter((id) => getBackend(id)),
      };
    }
  } catch {
    // Ignore parse errors
  }
  return DEFAULT_SETTINGS;
}

// Restore state from shared URL hash
function initialSession() {
  const settings = loadSettings();
  const encoded = new URLSearchParams(window.location.hash.slice(1)).get("s");
  const shared = encoded && decodeShareState(encoded);
  if (!shared) {
    return { rule: sigmaExamples[0].yaml, settings, shared: false };
  }
  const targets = Array.isArray(shared.targets)
    ? [...new Set(shared.targets.filter((id) => getBackend(id)))]
    : null;
  // An empty selection is intentional. Keep the fallback for unknown targets.
  const compare =
    targets !== null && (targets.length > 0 || shared.targets?.length === 0);
  return {
    rule: shared.rule,
    settings: {
      ...settings,
      multiMode: compare,
      selectedMulti: compare ? targets : settings.selectedMulti,
      selectedBackend: toAvailableBackendId(shared.backend),
      selectedPipeline: shared.pipeline ?? "",
      customPipelineYaml: shared.customPipeline ?? "",
    },
    shared: true,
  };
}

export function useConverterSettings() {
  const [session, setSession] = useState(initialSession);
  const { rule, settings, shared } = session;

  // Persist settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  useEffect(() => {
    if (shared) {
      // Clean up the URL hash after restoring
      window.history.replaceState(null, "", window.location.pathname);
      trackSigmaRuleImported("share");
    }
  }, [shared]);

  function updateSettings(changes: Partial<ConverterSettings>) {
    setSession((current) => ({
      ...current,
      settings: { ...current.settings, ...changes },
    }));
  }

  function setRule(text: string) {
    setSession((current) => ({ ...current, rule: text }));
  }

  function shareUrl() {
    const encoded = encodeShareState({
      backend: settings.selectedBackend,
      targets: settings.multiMode ? settings.selectedMulti : undefined,
      customPipeline: settings.customPipelineYaml || undefined,
      pipeline: settings.selectedPipeline || undefined,
      rule,
    });
    return `${window.location.origin}${window.location.pathname}#s=${encoded}`;
  }

  return { rule, setRule, settings, updateSettings, shareUrl };
}
