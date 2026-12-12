import { useEffect, useState } from "react";

import { SigmaConverter } from "@/lib/sigma/sigma-converter";
import type { PipelineInfo } from "@/lib/sigma/types";

interface EngineState {
  converter: SigmaConverter | null;
  progress: number;
  error?: string;
  pipelines: PipelineInfo[];
}

const LOADING: EngineState = { converter: null, progress: 0, pipelines: [] };

export function useSigmaEngine() {
  const [engine, setEngine] = useState(LOADING);

  const failed = Boolean(engine.error && !engine.converter);
  useEffect(() => {
    if (failed) {
      return;
    }
    const converter = new SigmaConverter();
    let active = true;
    converter.onProgress((progress) => {
      if (active) {
        setEngine({ ...LOADING, progress });
      }
    });

    async function start() {
      try {
        await converter.initialize();
        if (!active) {
          return;
        }
        setEngine({ converter, progress: 1, pipelines: [] });
        const pipelines = await converter.getAvailablePipelines();
        if (active) {
          setEngine({ converter, progress: 1, pipelines });
        }
      } catch (error) {
        if (active) {
          setEngine((state) => ({
            ...state,
            error:
              error instanceof Error ? error.message : "Failed to initialize",
          }));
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
