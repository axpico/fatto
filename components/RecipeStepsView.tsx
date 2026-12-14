"use client";

import { useState, type ReactNode } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { RecipeTable } from "@/components/RecipeTable";
import { useRecipeView } from "@/lib/recipeView";
import type { Ingredient } from "@/components/cook/types";

const TABS = [
  { value: "lista", label: "Lista" },
  { value: "tabella", label: "Tabella" },
];

// Lista | Tabella. La lista arriva già renderizzata (anche dal server) e resta identica; la tabella
// si monta solo alla prima scelta di "Tabella" e poi resta montata, così tornare indietro non rifà il fetch.
export function RecipeStepsView({
  heading,
  listView,
  recipeId,
  baseServings,
  ingredients,
}: {
  heading?: ReactNode;
  listView: ReactNode;
  recipeId: string;
  baseServings: number;
  ingredients: Ingredient[];
}) {
  const [view, setView] = useRecipeView();
  const [tableMounted, setTableMounted] = useState(false);
  if (view === "tabella" && !tableMounted) setTableMounted(true);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {heading}
        <Tabs
          tabs={TABS}
          value={view}
          onChange={(v) => setView(v === "tabella" ? "tabella" : "lista")}
          aria-label="Vista dei passaggi"
        />
      </div>
      <div role="tabpanel" id="panel-lista" aria-labelledby="tab-lista" hidden={view !== "lista"}>
        {listView}
      </div>
      <div role="tabpanel" id="panel-tabella" aria-labelledby="tab-tabella" hidden={view !== "tabella"}>
        {tableMounted && (
          <RecipeTable
            recipeId={recipeId}
            baseServings={baseServings}
            ingredients={ingredients}
            onBack={() => setView("lista")}
          />
        )}
      </div>
    </>
  );
}
