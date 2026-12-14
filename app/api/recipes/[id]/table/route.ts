import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireApiUser } from "@/lib/auth";
import { findOrNotFound, type RouteParams } from "@/lib/apiRoute";
import { orderedIngredientsAndSteps } from "@/lib/recipeInclude";
import { isTableRateLimited } from "@/lib/rateLimit";
import { buildRecipeTable } from "@/lib/ai/recipeTable";
import { fallbackTable } from "@/lib/recipeTable/fallback";

type Params = RouteParams<{ id: string }>;

const NON_DISPONIBILE = "Questa ricetta non si presta alla tabella";

// Tabella derivata al volo (AI, poi fallback senza AI): niente viene salvato. Una ricetta non
// convertibile è un esito normale, quindi 200 con status "unavailable", non un errore.
export async function GET(_request: Request, { params }: Params) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const { record: recipe, notFound } = await findOrNotFound(
    () => prisma.recipe.findUnique({ where: { id }, include: orderedIngredientsAndSteps }),
    "Ricetta non trovata",
  );
  if (notFound) return notFound;

  const { ingredients, steps } = recipe;
  if (ingredients.length === 0 || steps.length === 0) {
    return Response.json({ status: "unavailable", reason: NON_DISPONIBILE });
  }

  const hasAiKey = Boolean(env.ANTHROPIC_API_KEY || env.GROQ_API_KEY || env.OPENROUTER_API_KEY);
  // oltre il limite niente AI, ma la tabella automatica costa poco e la si dà comunque
  if (hasAiKey && !isTableRateLimited(user.id)) {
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
      return Response.json({ status: "ok", table, source: "ai" });
    } catch (err) {
      console.error("[tabella] AI non riuscita, uso la tabella automatica:", err);
    }
  }

  const table = fallbackTable(ingredients, steps);
  return table
    ? Response.json({ status: "ok", table, source: "auto" })
    : Response.json({ status: "unavailable", reason: NON_DISPONIBILE });
}
