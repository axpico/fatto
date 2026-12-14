import { ingredientIndex, type RecipeTable, type TablePhase } from "@/lib/recipeTable/schema";

export type LayoutCell =
  | { kind: "ingredients"; ingredientIndexes: number[]; rowSpan: number; colSpan: number }
  | { kind: "step"; cellId: string; text: string; rowSpan: number; colSpan: number }
  | { kind: "gap"; rowSpan: number; colSpan: number };

export type LayoutRow = { cells: LayoutCell[]; groupStart: boolean };

export type TableLayout = { header: TablePhase[]; rows: LayoutRow[] };

type Unit = { ingredients: number[] } | { cellId: string };

/**
 * Albero (già validato da validateTable) → righe di <td> con rowSpan/colSpan.
 * Visita in profondità dalla cella finale: le foglie di ogni cella restano contigue, quindi il
 * rowSpan di una cella è il numero di righe sotto di lei. Colonna 0 = ingredienti, 1 + fase = celle.
 * Con compact, ingredienti consecutivi che entrano nella stessa cella condividono una riga.
 */
export function layoutTable(table: RecipeTable, { compact = false }: { compact?: boolean } = {}): TableLayout {
  const byId = new Map(table.cells.map((c) => [c.id, c]));
  const used = new Set(table.cells.flatMap((c) => c.inputs));
  const root = table.cells.find((c) => !used.has(c.id));
  if (!root) throw new Error("tabella senza cella finale");

  const rootId = root.id;
  const rows: LayoutRow[] = [];

  function walk(cellId: string): { start: number; count: number } {
    const cell = byId.get(cellId)!;
    const col = 1 + cell.phase;
    const start = rows.length;

    const units: Unit[] = [];
    for (const input of cell.inputs) {
      const idx = ingredientIndex(input);
      const last = units.at(-1);
      if (idx === null) units.push({ cellId: input });
      else if (compact && last && "ingredients" in last) last.ingredients.push(idx);
      else units.push({ ingredients: [idx] });
    }

    units.forEach((unit, u) => {
      let first: number;
      let count: number;
      let childCol: number;
      if ("ingredients" in unit) {
        first = rows.length;
        count = 1;
        childCol = 0;
        rows.push({
          cells: [{ kind: "ingredients", ingredientIndexes: unit.ingredients, rowSpan: 1, colSpan: 1 }],
          groupStart: false,
        });
      } else {
        ({ start: first, count } = walk(unit.cellId));
        childCol = 1 + byId.get(unit.cellId)!.phase;
      }
      // componenti separati sotto la cella finale; ingredienti diretti consecutivi = un solo gruppo
      const prevIsIngredient = u > 0 && "ingredients" in units[u - 1] && "ingredients" in unit;
      if (cellId === rootId && first > 0 && !prevIsIngredient) rows[first].groupStart = true;
      // il componente aspetta: cella vuota tra la sua colonna e quella del genitore
      const gap = col - childCol - 1;
      if (gap > 0) rows[first].cells.push({ kind: "gap", rowSpan: count, colSpan: gap });
    });

    rows[start].cells.push({ kind: "step", cellId, text: cell.text, rowSpan: rows.length - start, colSpan: 1 });
    return { start, count: rows.length - start };
  }

  walk(root.id);
  return { header: table.phases, rows };
}
