import type { RecipeFormData } from "@/components/RecipeForm";
import type { ExtractedRecipe } from "@/lib/ai/schema";

export type ImportedRecipe = Omit<ExtractedRecipe, "steps"> & {
  photoUrl?: string | null;
  galleryFilenames?: string[];
  warnings?: string[];
  steps: (ExtractedRecipe["steps"][number] & { image_filename?: string | null })[];
};

export type ImportSource = { url: string; isVideo?: boolean };

type ImportStreamLine = { stage: string } | ({ done: true; error: string }) | (ImportedRecipe & { done: true; provider?: string });

/** Legge una risposta NDJSON in streaming (una riga { stage } per avanzamento, poi { done: true, ... }
 * o { done: true, error }), invocando onStage per ogni stage e restituendo il payload finale. */
export async function runImportStream(
  url: string,
  init: RequestInit,
  onStage: (stage: string) => void,
  signal?: AbortSignal,
): Promise<ImportedRecipe & { provider?: string }> {
  const res = await fetch(url, { ...init, signal });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => null);
    throw new Error((body as { error?: string } | null)?.error ?? "Importazione fallita");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalLine: ImportStreamLine | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const parsed: ImportStreamLine = JSON.parse(line);
      if ("stage" in parsed) onStage(parsed.stage);
      else finalLine = parsed;
    }
  }

  if (!finalLine || "error" in finalLine) {
    throw new Error((finalLine as { error?: string } | null)?.error ?? "Importazione fallita");
  }
  return finalLine;
}

export function mapExtractedToFormData(extracted: ImportedRecipe, source?: ImportSource): Partial<RecipeFormData> {
  const n = extracted.nutrition;
  return {
    title: extracted.title,
    description: extracted.description ?? "",
    tags: extracted.tags,
    equipment: extracted.equipment,
    sourceUrl: source?.url ?? "",
    videoUrl: source?.isVideo ? source.url : "",
    // copertina prima, poi il resto della galleria (nel video la copertina è anche un fotogramma)
    photos: [...new Set([extracted.photoUrl, ...(extracted.galleryFilenames ?? [])])]
      .filter((f): f is string => !!f)
      .map((filename) => ({ kind: "existing" as const, filename })),
    nutrition: {
      caloriesKcal: n?.calories ?? null,
      proteinG: n?.protein_g ?? null,
      carbsG: n?.carbs_g ?? null,
      fatG: n?.fat_g ?? null,
      fiberG: n?.fiber_g ?? null,
      sugarG: n?.sugar_g ?? null,
      saturatedFatG: n?.saturated_fat_g ?? null,
      sodiumMg: n?.sodium_mg ?? null,
    },
    servingsBase: extracted.servings,
    prepTimeMinutes: extracted.prep_time_minutes,
    cookTimeMinutes: extracted.cook_time_minutes,
    ingredients: extracted.ingredients.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit: i.unit,
      optional: i.optional,
    })),
    steps: extracted.steps.map((s) => ({
      instruction: s.instruction,
      timerMinutes: s.timer_minutes,
      optional: s.optional,
      imageFilename: s.image_filename ?? null,
      imageFile: null,
    })),
  };
}

export type Duplicate = { id: string; title: string };

export async function findDuplicate(url: string): Promise<Duplicate | null> {
  try {
    const res = await fetch(`/api/recipes?sourceUrl=${encodeURIComponent(url.trim())}`);
    if (!res.ok) return null;
    const rows: Duplicate[] = await res.json();
    return rows[0] ?? null;
  } catch {
    return null; // best-effort: a failed check must not block the import
  }
}

export const LINK_STAGES = ["Scaricando pagina...", "Estraendo ricetta..."];
export const FILE_STAGES = ["Leggendo il file...", "Estraendo ricetta..."];
export const VIDEO_STAGES = [
  "Scaricando video...",
  "Trascrivendo audio...",
  "Estraendo fotogrammi...",
  "Estraendo ricetta...",
];
export const TEXT_STAGES = ["Estraendo ricetta..."];
