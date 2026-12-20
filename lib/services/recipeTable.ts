import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { orderedIngredientsAndSteps } from "@/lib/recipeInclude";
import { isTableRateLimited } from "@/lib/rateLimit";
import { buildRecipeTable } from "@/lib/ai/recipeTable";
import { fallbackTable } from "@/lib/recipeTable/fallback";

const NON_DISPONIBILE = "Questa ricetta non si presta alla tabella";

// Tabella derivata al volo (AI, poi fallback senza AI): niente viene salvato. Una ricetta non
// convertibile è un esito normale ("unavailable"), non un errore. null = ricetta inesistente.
export async function recipeTable(userId: string, id: string) {
  const recipe = await prisma.recipe.findUnique({ where: { id }, include: orderedIngredientsAndSteps });
  if (!recipe) return null;

  const { ingredients, steps } = recipe;
  if (ingredients.length === 0 || steps.length === 0) return { status: "unavailable" as const, reason: NON_DISPONIBILE };

  const hasAiKey = Boolean(env.ANTHROPIC_API_KEY || env.GROQ_API_KEY || env.OPENROUTER_API_KEY);
  // oltre il limite niente AI, ma la tabella automatica costa poco e la si dà comunque
  if (hasAiKey && !isTableRateLimited(userId)) {
    try {
      const table = await buildRecipeTable({
        title: recipe.title,
        servings: recipe.servingsBase,
        ingredients: ingredients.map((ing, i) => ({
          i,
          name: ing.name,
          quantity: ing.quantity,
          unit: ing.unit,
          optional: ing.optional,
        })),
        steps: steps.map((s, n) => ({ n: n + 1, instruction: s.instruction, timerMinutes: s.timerMinutes })),
      });
      return { status: "ok" as const, table, source: "ai" as const };
    } catch (err) {
      console.error("[tabella] AI non riuscita, uso la tabella automatica:", err);
    }
  }

  const table = fallbackTable(ingredients, steps);
  return table
    ? { status: "ok" as const, table, source: "auto" as const }
    : { status: "unavailable" as const, reason: NON_DISPONIBILE };
}
