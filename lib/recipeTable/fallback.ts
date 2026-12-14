import { ingredientsInStep } from "@/lib/stepIngredients";
import type { RecipeTable } from "@/lib/recipeTable/schema";
import { validateTable } from "@/lib/recipeTable/validate";

/**
 * Tabella senza AI: catena lineare, una colonna per passaggio. Ogni ingrediente entra nel primo
 * passaggio che lo nomina; quelli mai nominati entrano nel primo. I passaggi iniziali senza
 * ingredienti propri vengono uniti al primo che ne ha. Null se non c'è niente da tabulare.
 * shortcut: nessun parallelismo, solo il match per nome di stepIngredients; serve l'AI per l'albero vero.
 */
export function fallbackTable(
  ingredients: { name: string }[],
  steps: { instruction: string; timerMinutes: number | null }[],
): RecipeTable | null {
  if (ingredients.length === 0 || steps.length === 0) return null;

  const claimed = new Set<number>();
  const entering = steps.map((step) => {
    const fresh = ingredientsInStep(step.instruction, ingredients)
      .map((ing) => ingredients.indexOf(ing))
      .filter((i) => !claimed.has(i));
    fresh.forEach((i) => claimed.add(i));
    return fresh;
  });
  const unnamed = ingredients.map((_, i) => i).filter((i) => !claimed.has(i));
  const firstWithInputs = unnamed.length ? 0 : entering.findIndex((e) => e.length > 0);

  const table: RecipeTable = { phases: [], cells: [] };
  steps.forEach((step, s) => {
    if (s < firstWithInputs) return;
    const phase = table.phases.length;
    const ids = (s === firstWithInputs ? [...entering[s], ...unnamed] : entering[s]).map((i) => `i${i}`);
    const text =
      s === firstWithInputs
        ? steps
            .slice(0, s + 1)
            .map((st) => st.instruction)
            .join(" ")
        : step.instruction;
    table.phases.push({ label: `Passo ${s + 1}`, minutes: step.timerMinutes });
    table.cells.push({ id: `c${phase + 1}`, text, phase, inputs: phase === 0 ? ids : [`c${phase}`, ...ids] });
  });

  // costruita per essere valida: se non lo è, è un bug qui, meglio "non disponibile" che una tabella rotta
  return validateTable(table, ingredients.length, { maxPhases: Infinity }) === null ? table : null;
}
