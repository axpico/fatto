"use client";

import { Icon } from "@/components/ui/Icon";
import { Check } from "lucide-react";
import { formatQuantity } from "@/components/ServingsAdjuster";
import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";
import { useUnitPreference } from "@/lib/unitPreference";
import { useRecipeServings } from "@/lib/useRecipeServings";
import { useCheckedIngredients } from "@/lib/useCheckedIngredients";
import { ingredientsInStep } from "@/lib/stepIngredients";
import type { Ingredient } from "@/components/cook/types";

// "In questo passo": the ingredients the current step names, scaled like the ingredients sheet,
// tap to tick them off (same checked set as the sheet and the recipe page).
export function StepIngredientChips({
  recipeId,
  baseServings,
  instruction,
  ingredients,
}: {
  recipeId: string;
  baseServings: number;
  instruction: string;
  ingredients: Ingredient[];
}) {
  const [servings] = useRecipeServings(recipeId, baseServings);
  const [checkedIds, toggleChecked] = useCheckedIngredients(recipeId);
  const [useMetric] = useUnitPreference();
  const inStep = ingredientsInStep(instruction, ingredients);
  if (inStep.length === 0) return null;

  return (
    <section aria-label="In questo passo" className="flex w-full max-w-xl flex-col items-center gap-2">
      <h2 className="data uppercase tracking-wide text-muted-foreground">In questo passo</h2>
      <ul className="flex flex-wrap justify-center gap-2">
        {inStep.map((ing) => {
          const scaled = scaleQuantity(ing.quantity, baseServings, servings);
          const display = scaled !== null ? applyUnitPreference(scaled, ing.unit, useMetric, ing.name) : null;
          const checked = checkedIds.has(ing.id);
          return (
            <li key={ing.id}>
              <button
                type="button"
                aria-pressed={checked}
                onClick={() => toggleChecked(ing.id)}
                className="press inline-flex min-h-11 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-base hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {checked && <Icon icon={Check} size="sm" />}
                <span className="strike font-medium" data-checked={checked}>
                  {ing.name}
                </span>
                {display !== null && (
                  <span className="data text-muted-foreground">
                    {formatQuantity(display.quantity)} {display.unit ?? ""}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
