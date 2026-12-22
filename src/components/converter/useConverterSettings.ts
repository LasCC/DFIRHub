import { useEffect, useState } from "react";

import { trackSigmaRuleImported } from "@/lib/analytics";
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

function loadSettings(): ConverterSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      // Only restore settings that still have a control in the converter.
      const saved: Partial<ConverterSettings> = JSON.parse(stored);
      return {
        autoConvert: saved.autoConvert ?? DEFAULT_SETTINGS.autoConvert,
        multiMode: saved.multiMode ?? DEFAULT_SETTINGS.multiMode,
        selectedBackend: toAvailableBackendId(saved.selectedBackend ?? ""),
        selectedMulti: Array.isArray(saved.selectedMulti)
          ? saved.selectedMulti.filter((id) => getBackend(id))
          : DEFAULT_SETTINGS.selectedMulti,
        selectedPipeline:
          typeof saved.selectedPipeline === "string"
            ? saved.selectedPipeline
            : DEFAULT_SETTINGS.selectedPipeline,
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
      selectedPipeline:
        typeof shared.pipeline === "string" ? shared.pipeline : "",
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
      pipeline: settings.selectedPipeline || undefined,
      rule,
    });
    return `${window.location.origin}${window.location.pathname}#s=${encoded}`;
  }

  return { rule, setRule, settings, updateSettings, shareUrl };
}
