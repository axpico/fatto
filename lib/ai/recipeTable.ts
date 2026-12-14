import { recipeTableSystemPrompt } from "@/lib/ai/prompt";
import { runAiTask, AiTaskError } from "@/lib/ai/runAiTask";
import { recipeTableSchema, type RecipeTable } from "@/lib/recipeTable/schema";
import { validateTable } from "@/lib/recipeTable/validate";

export type RecipeTableInput = {
  title: string;
  servings: number;
  ingredients: { i: number; name: string; quantity: number | null; unit: string | null; optional: boolean }[];
  steps: { n: number; instruction: string; timerMinutes: number | null }[];
};

/** Tabella della ricetta dall'AI. La cache di runAiTask è per input: modificare la ricetta la rigenera.
 * Un solo retry col motivo della validazione fallita, poi AiTaskError. */
export async function buildRecipeTable(input: RecipeTableInput): Promise<RecipeTable> {
  const opts = { systemPrompt: recipeTableSystemPrompt, schema: recipeTableSchema };
  let reason: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const payload = reason ? { ...input, erroreValidazione: reason } : input;
    const { result } = await runAiTask(JSON.stringify(payload), opts);
    reason = validateTable(result, input.ingredients.length);
    if (!reason) return result;
    console.warn(`[ai] tabella non valida (tentativo ${attempt + 1}): ${reason}`);
  }
  throw new AiTaskError("Tabella non disponibile per questa ricetta");
}
