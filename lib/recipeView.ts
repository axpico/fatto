"use client";

import { useLocalStorageSync } from "@/lib/useLocalStorageSync";

export type RecipeView = "lista" | "tabella";

const VIEW_STORAGE_KEY = "fatto-recipe-view";
const VIEW_EVENT = "fatto-recipe-view-change";
const COMPACT_STORAGE_KEY = "fatto-recipe-table-compact";
const COMPACT_EVENT = "fatto-recipe-table-compact-change";

/** Vista dei passaggi scelta su questo dispositivo (Lista o Tabella): pagina ricetta, stampa, cottura. */
export function useRecipeView(): [RecipeView, (view: RecipeView) => void] {
  return useLocalStorageSync<RecipeView>(
    VIEW_STORAGE_KEY,
    VIEW_EVENT,
    (stored) => (stored === "tabella" ? "tabella" : "lista"),
    "lista",
  );
}

/** Tabella compatta: ingredienti che entrano nello stesso passaggio condividono una riga. */
export function useTableCompact(): [boolean, (compact: boolean) => void] {
  const [compact, set] = useLocalStorageSync(COMPACT_STORAGE_KEY, COMPACT_EVENT, (s) => s === "1", false);
  return [compact, (next) => set(next ? "1" : "0")];
}
