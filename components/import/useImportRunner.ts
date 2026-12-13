"use client";

import { useEffect, useRef, useState } from "react";
import { mapExtractedToFormData, runImportStream, type ImportSource } from "./importClient";
import type { RecipeFormData } from "@/components/RecipeForm";

export type RunImport = (
  endpoint: string,
  init: RequestInit,
  stages: string[],
  source?: ImportSource,
) => Promise<void>;

/** Stato della chiamata di import in streaming: loading, stage corrente, errore, annulla. */
export function useImportRunner(
  onResult: (form: Partial<RecipeFormData>, provider: string | null, warnings: string[]) => void,
) {
  const [loading, setLoading] = useState(false);
  const [stages, setStages] = useState<string[]>([]);
  const [stageIndex, setStageIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!loading) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [loading]);

  const run: RunImport = async (endpoint, init, nextStages, source) => {
    setLoading(true);
    setStageIndex(-1);
    setStages(nextStages);
    setError(null);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      const data = await runImportStream(endpoint, init, (stage) => setStageIndex(nextStages.indexOf(stage)), controller.signal);
      onResult(mapExtractedToFormData(data, source), data.provider ?? null, data.warnings ?? []);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStageIndex(-1);
      } else {
        setError(err instanceof Error ? err.message : "Importazione fallita");
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    loading,
    setLoading,
    stages,
    stageIndex,
    error,
    setError,
    run,
    cancel: () => abortControllerRef.current?.abort(),
  };
}
