import { useEffect, useEffectEvent, useState } from "react";

import { trackConverterEngineFailed } from "@/lib/analytics";
import { SigmaConverter } from "@/lib/sigma/sigma-converter";
import type { SigmaRuntime } from "@/lib/sigma/worker/pyodide-packages";

interface EngineState {
  converter: SigmaConverter | null;
  progress: number;
  stage: string;
  error?: string;
  pipelines: string[];
}

const LOADING: EngineState = {
  converter: null,
  progress: 0,
  stage: "Loading Python",
  pipelines: [],
};

export function useSigmaEngine(runtime: SigmaRuntime) {
  // Switching targets should reuse interpreters. On retry, start with the current target.
  const initialRuntime = useEffectEvent(() => runtime);
  const [engine, setEngine] = useState(LOADING);

  const failed = Boolean(engine.error);
  useEffect(() => {
    if (failed) {
      return;
    }
    let active = true;
    let converter: SigmaConverter | undefined;
    function failure(message: string) {
      if (active) {
        trackConverterEngineFailed(message);
        setEngine({ ...LOADING, error: message });
      }
    }
    async function start() {
      try {
        converter = new SigmaConverter(
          (progress, stage) => {
            if (active) {
              setEngine({ ...LOADING, progress, stage });
            }
          },
          failure,
          initialRuntime()
        );
        const pipelines = await converter.ready;
        if (active) {
          setEngine({ converter, progress: 1, stage: "Ready", pipelines });
        }
      } catch (error) {
        failure(
          error instanceof Error ? error.message : "Failed to initialize"
        );
      }
    }
    start();
    return () => {
      active = false;
      converter?.destroy();
    };
  }, [failed]);

  function retry() {
    setEngine(LOADING);
  }

  return { ...engine, retry };
}
