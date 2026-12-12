import { useEffect, useState } from "react";

import { trackConverterEngineFailed } from "@/lib/analytics";
import { SigmaConverter } from "@/lib/sigma/sigma-converter";
import type { PipelineInfo } from "@/lib/sigma/types";

interface EngineState {
  converter: SigmaConverter | null;
  progress: number;
  stage: string;
  error?: string;
  pipelines: PipelineInfo[];
}

const LOADING: EngineState = {
  converter: null,
  progress: 0,
  stage: "Loading Python",
  pipelines: [],
};

export function useSigmaEngine() {
  const [engine, setEngine] = useState(LOADING);

  const failed = Boolean(engine.error && !engine.converter);
  useEffect(() => {
    if (failed) {
      return;
    }
    const converter = new SigmaConverter();
    let active = true;
    converter.onProgress((progress, stage) => {
      if (active) {
        setEngine({ ...LOADING, progress, stage });
      }
    });

    async function start() {
      try {
        await converter.initialize();
        if (!active) {
          return;
        }
        setEngine({ converter, progress: 1, stage: "Ready", pipelines: [] });
        const pipelines = await converter.getAvailablePipelines();
        if (active) {
          setEngine((state) => ({ ...state, pipelines }));
        }
      } catch (error) {
        if (active) {
          const message =
            error instanceof Error ? error.message : "Failed to initialize";
          trackConverterEngineFailed(message);
          setEngine((state) => ({ ...state, error: message }));
        }
      }
    }
    start();
    return () => {
      active = false;
      converter.destroy();
    };
  }, [failed]);

  function retry() {
    setEngine(LOADING);
  }

  return { ...engine, retry };
}
