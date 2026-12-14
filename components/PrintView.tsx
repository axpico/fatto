"use client";

import Link from "next/link";
import { ArrowLeft, Timer } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Mestolo } from "@/components/icons";
import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";
import { useUnitPreference } from "@/lib/unitPreference";
import { useRecipeServings } from "@/lib/useRecipeServings";
import { formatQuantity, ServingsStepper } from "@/components/ServingsAdjuster";
import { UnitToggle } from "@/components/UnitToggle";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { UploadedImage } from "@/components/UploadedImage";
import { NUTRITION_FIELDS } from "@/lib/nutrition";
import { useRecipeView } from "@/lib/recipeView";
import { RecipeTable } from "@/components/RecipeTable";

type Recipe = {
  id: string;
  title: string;
  description: string | null;
  photoUrl: string | null;
  servingsBase: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string | null;
  equipment: string[];
  ingredients: { id: string; name: string; quantity: number | null; unit: string | null; optional: boolean }[];
  steps: { id: string; instruction: string; timerMinutes: number | null; optional: boolean }[];
  tags: { id: string; name: string }[];
  nutrition: {
    caloriesKcal: number | null;
    proteinG: number | null;
    carbsG: number | null;
    fatG: number | null;
    fiberG: number | null;
    sugarG: number | null;
    saturatedFatG: number | null;
    sodiumMg: number | null;
  } | null;
};

export function PrintView({ recipe, qrDataUrl }: { recipe: Recipe; qrDataUrl: string }) {
  const [servings, setServings] = useRecipeServings(recipe.id, recipe.servingsBase);
  const [useMetric] = useUnitPreference();
  const [view] = useRecipeView();

  const stepsList = (
    <ol className="mt-2 space-y-3">
      {recipe.steps.map((step, i) => (
        <li key={step.id} className="flex gap-4 break-inside-avoid">
          <span className="font-display w-10 shrink-0 text-4xl leading-none" aria-hidden="true">{i + 1}</span>
          <span className="leading-7">
            {step.instruction}
            {step.timerMinutes != null && ` (${step.timerMinutes} min)`}
            {step.optional && " (facoltativo)"}
          </span>
        </li>
      ))}
    </ol>
  );

  const totalMinutes =
    recipe.prepTimeMinutes != null && recipe.cookTimeMinutes != null
      ? recipe.prepTimeMinutes + recipe.cookTimeMinutes
      : null;

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-surface p-5 text-foreground sm:my-8 sm:border sm:border-border sm:p-8 print:my-0 print:max-w-none print:p-0">
      {/* vista Tabella: stampa in orizzontale, così la tabella ha spazio per le colonne. Una regola
          @page semplice e non una pagina con nome: è supportata da più browser */}
      {view === "tabella" && <style>{"@media print { @page { size: A4 landscape; } }"}</style>}
      <Link href={`/recipes/${recipe.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground print:hidden">
        <Icon icon={ArrowLeft} size="sm" /> Torna alla ricetta
      </Link>
      <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <ServingsStepper servings={servings} onChange={setServings} />
        <UnitToggle />
        <Button type="button" variant="secondary" onClick={() => window.print()}>
          Stampa / Salva PDF
        </Button>
      </div>

      {recipe.photoUrl && (
        <UploadedImage
          filename={recipe.photoUrl}
          alt={recipe.title}
          className="mb-4 h-56 w-full object-cover print:break-inside-avoid"
        />
      )}

      <h1 className="page-title">{recipe.title}</h1>
      {recipe.description && <p className="mt-2 max-w-2xl leading-7 text-muted-foreground">{recipe.description}</p>}

      <div className="data mt-4 flex flex-wrap gap-x-5 gap-y-2 text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Icon icon={Mestolo} size="sm" /> Porzioni {servings}</span>
        {recipe.prepTimeMinutes != null && <span className="inline-flex items-center gap-1"><Icon icon={Timer} size="sm" /> Prep {recipe.prepTimeMinutes} min</span>}
        {recipe.cookTimeMinutes != null && <span className="inline-flex items-center gap-1"><Icon icon={Timer} size="sm" /> Cottura {recipe.cookTimeMinutes} min</span>}
        {totalMinutes != null && <span className="inline-flex items-center gap-1"><Icon icon={Timer} size="sm" /> Totale {totalMinutes} min</span>}
      </div>

      {recipe.tags.length > 0 && (
        <p className="mt-1 text-sm text-muted-foreground">
          {recipe.tags.map((t) => t.name).join(" · ")}
        </p>
      )}

      <hr className="my-6 border-border" />

      {recipe.equipment.length > 0 && (
        <section className="break-inside-avoid">
          <h2 className="section-title">Attrezzatura</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {recipe.equipment.map((item) => (
              <Badge key={item}>{item}</Badge>
            ))}
          </div>
        </section>
      )}

      <h2 className="mt-8 section-title">Ingredienti</h2>
      <ul className="mt-2 divide-y divide-border border-y border-border">
        {recipe.ingredients.map((ing) => {
          const scaled = scaleQuantity(ing.quantity, recipe.servingsBase, servings);
          const display = scaled != null ? applyUnitPreference(scaled, ing.unit, useMetric, ing.name) : null;
          return (
            <li key={ing.id} className="flex justify-between gap-4 py-1.5 break-inside-avoid">
              <span>
                {ing.name}
                {ing.optional && " (facoltativo)"}
              </span>
              {display != null && (
                <span className="data shrink-0 text-right">
                  {formatQuantity(display.quantity)} {display.unit ?? ""}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 section-title">Passaggi</h2>
      {view === "tabella" ? (
        <div className="mt-2">
          <RecipeTable
            recipeId={recipe.id}
            baseServings={recipe.servingsBase}
            ingredients={recipe.ingredients}
            variant="print"
            listFallback={stepsList}
          />
        </div>
      ) : (
        stepsList
      )}

      {recipe.nutrition && (
        <section className="mt-6 break-inside-avoid">
          <h2 className="section-title">Valori nutrizionali (per porzione)</h2>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {NUTRITION_FIELDS.map(({ key, label, unit }) => {
              const value = recipe.nutrition![key];
              if (value == null) return null;
              return (
                <div key={key} className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="data text-foreground">
                    {value} {unit}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}

      <div className="mt-8 flex items-center justify-between gap-4 border-t border-border pt-4 break-inside-avoid">
        {recipe.sourceUrl ? (
          <p className="text-xs text-muted-foreground">Fonte: {recipe.sourceUrl}</p>
        ) : (
          <span />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrDataUrl} alt="Link alla ricetta" className="h-20 w-20 shrink-0" />
      </div>
    </div>
  );
}
