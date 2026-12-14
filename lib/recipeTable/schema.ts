import { z } from "zod";

// Tabella "alla Cooking for Engineers" generata dall'AI: solo in memoria, mai salvata nel DB.
// Niente vincoli min/max qui: lo schema va anche all'output strutturato dei provider, le regole
// vere stanno in validateTable.
export const recipeTableSchema = z.object({
  phases: z.array(z.object({ label: z.string(), minutes: z.number().nullable() })),
  cells: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      phase: z.number(),
      // "i0".."iN" = ingrediente per indice (ordine sortOrder), "cX" = un'altra cella
      inputs: z.array(z.string()),
    }),
  ),
});

export type RecipeTable = z.infer<typeof recipeTableSchema>;
export type TablePhase = RecipeTable["phases"][number];
export type TableCell = RecipeTable["cells"][number];

/** Indice dell'ingrediente se l'input è "iN", altrimenti null (riferimento a una cella). */
export function ingredientIndex(input: string): number | null {
  const m = /^i(\d+)$/.exec(input);
  return m ? Number(m[1]) : null;
}
