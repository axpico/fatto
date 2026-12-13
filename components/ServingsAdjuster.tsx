"use client";

import { useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Mestolo } from "@/components/icons";
import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";
import { useUnitPreference } from "@/lib/unitPreference";
import { useRecipeServings } from "@/lib/useRecipeServings";
import { useCheckedIngredients } from "@/lib/useCheckedIngredients";
import { Button } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { UnitToggle } from "@/components/UnitToggle";

type Ingredient = {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  optional: boolean;
};

export function formatQuantity(n: number) {
  return Number(n.toFixed(2)).toString().replace(".", ",");
}

// stepper -/input/+ condiviso da ServingsAdjuster (pagina ricetta) e ServingsStepper (modalità
// cottura), che differiscono solo per lo stile dell'input e per un'etichetta opzionale
function ServingsStepperCore({
  servings,
  onChange,
  inputClassName = "w-16 py-1.5 text-center",
}: {
  servings: number;
  onChange: (servings: number) => void;
  inputClassName?: string;
}) {
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => onChange(Math.max(1, servings - 1))}
        className="h-10 w-10 px-0"
        aria-label="Diminuisci porzioni"
      >
        <Icon icon={Minus} size="sm" />
      </Button>
      <ServingsInput servings={servings} onChange={onChange} className={`${inputClassName} ${inputClasses} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`} />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => onChange(servings + 1)}
        className="h-10 w-10 px-0"
        aria-label="Aumenta porzioni"
      >
        <Icon icon={Plus} size="sm" />
      </Button>
    </>
  );
}

// typing keeps the raw text (clearing the field to type "12" no longer snaps to 1); valid values
// apply live, the field is clamped back to a valid number on blur
function ServingsInput({
  servings,
  onChange,
  className,
}: {
  servings: number;
  onChange: (servings: number) => void;
  className: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={1}
      aria-label="Porzioni"
      value={draft ?? servings}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Math.floor(Number(e.target.value));
        if (n >= 1) onChange(n);
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}

export function ServingsAdjuster({
  recipeId,
  baseServings,
  ingredients,
}: {
  recipeId: string;
  baseServings: number;
  ingredients: Ingredient[];
}) {
  const [servings, setServings] = useRecipeServings(recipeId, baseServings);
  const [checkedIds, toggleChecked] = useCheckedIngredients(recipeId);
  const [useMetric] = useUnitPreference();

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center justify-between gap-3 !p-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground"><Icon icon={Mestolo} size="sm" /> Porzioni</p>
          <p className="text-xs text-muted-foreground">Le quantità si aggiornano automaticamente.</p>
        </div>
        <div className="flex items-center gap-2">
          <ServingsStepperCore
            servings={servings}
            onChange={setServings}
            inputClassName="data h-10 w-14 py-1 text-center font-semibold"
          />
          {servings !== baseServings && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setServings(baseServings)}
              aria-label={`Ripristina ${baseServings} porzioni`}
              className="h-10 w-10 px-0"
            >
              <Icon icon={RotateCcw} size="sm" />
            </Button>
          )}
        </div>
        <UnitToggle />
      </div>

      <ul className="divide-y divide-border border-y border-border" aria-label={`Ingredienti per ${servings} porzioni`}>
        {ingredients.map((ing) => {
          const scaled = scaleQuantity(ing.quantity, baseServings, servings);
          const display = scaled !== null ? applyUnitPreference(scaled, ing.unit, useMetric, ing.name) : null;
          const checked = checkedIds.has(ing.id);
          return (
            <li key={ing.id}>
              <label className="flex cursor-pointer items-start gap-3 py-3 transition-colors hover:bg-surface-secondary">
                <Checkbox checked={checked} onChange={() => toggleChecked(ing.id)} className="mt-0.5 h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className={`block font-medium leading-6 text-foreground ${ing.optional ? "italic" : ""}`}>
                    <span className="strike" data-checked={checked}>{ing.name}</span>
                  </span>
                  {ing.optional && (
                    <Badge variant="neutral" size="sm" className="mt-1">
                      facoltativo
                    </Badge>
                  )}
                </span>
                {display !== null && (
                  <span
                    key={servings}
                    className={`value-pulse data shrink-0 text-right leading-6 ${checked ? "text-muted-foreground" : "text-foreground"}`}
                  >
                    {formatQuantity(display.quantity)} <span className="text-muted-foreground">{display.unit ?? ""}</span>
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ponytail: seconda pagina che regola le porzioni (modalità cottura) -> stepper estratto qui,
// componente puramente additivo, l'export default sopra resta intatto
export function ServingsStepper({
  servings,
  onChange,
}: {
  servings: number;
  onChange: (servings: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <label className="text-sm font-medium text-foreground">Porzioni</label>
      <ServingsStepperCore servings={servings} onChange={onChange} />
    </div>
  );
}
