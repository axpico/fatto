import { ingredientIndex, type RecipeTable } from "@/lib/recipeTable/schema";

/**
 * Controlla che la tabella sia un albero ben formato sugli ingredienti della ricetta.
 * Torna null se valida, altrimenti il motivo (in italiano: viene anche rimandato all'AI per il retry).
 */
export function validateTable(
  table: RecipeTable,
  ingredientCount: number,
  { maxPhases = 4 }: { maxPhases?: number } = {},
): string | null {
  const { phases, cells } = table;
  if (phases.length === 0) return "nessuna fase";
  if (phases.length > maxPhases) return `troppe fasi: ${phases.length}, massimo ${maxPhases}`;
  if (cells.length === 0) return "nessuna cella";

  const byId = new Map<string, RecipeTable["cells"][number]>();
  for (const cell of cells) {
    if (byId.has(cell.id)) return `id cella duplicato: ${cell.id}`;
    if (!Number.isInteger(cell.phase) || cell.phase < 0 || cell.phase >= phases.length) {
      return `fase non valida per ${cell.id}: ${cell.phase}`;
    }
    byId.set(cell.id, cell);
  }

  const ingredientUses = new Array<number>(ingredientCount).fill(0);
  const cellUses = new Map<string, number>(cells.map((c) => [c.id, 0]));
  for (const cell of cells) {
    if (cell.inputs.length === 0) return `cella senza input: ${cell.id}`;
    for (const input of cell.inputs) {
      const idx = ingredientIndex(input);
      if (idx !== null) {
        if (idx >= ingredientCount) return `ingrediente inesistente: ${input}`;
        ingredientUses[idx] += 1;
        continue;
      }
      const child = byId.get(input);
      if (!child) return `riferimento sconosciuto in ${cell.id}: ${input}`;
      // fase strettamente crescente lungo ogni arco: esclude anche i cicli (e l'auto-riferimento)
      if (child.phase >= cell.phase) {
        return `${input} deve stare in una fase precedente a ${cell.id}`;
      }
      cellUses.set(input, (cellUses.get(input) ?? 0) + 1);
    }
  }

  const missing = ingredientUses.flatMap((n, i) => (n === 0 ? [`i${i}`] : []));
  if (missing.length) return `ingredienti non usati: ${missing.join(", ")}`;
  const duplicated = ingredientUses.flatMap((n, i) => (n > 1 ? [`i${i}`] : []));
  if (duplicated.length) return `ingredienti usati più di una volta: ${duplicated.join(", ")}`;

  const roots = cells.filter((c) => cellUses.get(c.id) === 0);
  if (roots.length !== 1) return `serve esattamente una cella finale, trovate ${roots.length}`;
  const reused = cells.filter((c) => (cellUses.get(c.id) ?? 0) > 1).map((c) => c.id);
  if (reused.length) return `celle usate più di una volta: ${reused.join(", ")}`;
  if (roots[0].phase !== phases.length - 1) return `la cella finale ${roots[0].id} deve stare nell'ultima fase`;

  // un solo uso per cella + una sola radice + fasi crescenti ⇒ albero: ogni cella raggiungibile
  return null;
}
