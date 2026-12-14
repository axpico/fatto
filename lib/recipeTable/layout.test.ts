import { describe, expect, it } from "vitest";
import { layoutTable, type TableLayout } from "@/lib/recipeTable/layout";
import { PIADINE_TABLE } from "@/lib/recipeTable/fixtures";

/** Ogni (riga, colonna) coperta da esattamente una cella: la tabella non ha buchi né sovrapposizioni. */
function assertFullGrid({ header, rows }: TableLayout) {
  const cols = header.length + 1;
  const grid = rows.map(() => new Array<number>(cols).fill(0));
  rows.forEach((row, r) => {
    let c = 0;
    for (const cell of row.cells) {
      while (grid[r][c]) c++;
      for (let dr = 0; dr < cell.rowSpan; dr++) for (let dc = 0; dc < cell.colSpan; dc++) grid[r + dr][c + dc] += 1;
      c += cell.colSpan;
    }
  });
  expect(grid.flat().every((n) => n === 1)).toBe(true);
}

const summary = (layout: TableLayout) =>
  layout.rows.map((row) =>
    row.cells.map((c) =>
      c.kind === "ingredients"
        ? `i${c.ingredientIndexes.join("+")}`
        : c.kind === "step"
          ? `${c.cellId}x${c.rowSpan}`
          : `gap${c.rowSpan}/${c.colSpan}`,
    ),
  );

describe("layoutTable", () => {
  it("piadine: ordine delle righe, span, celle vuote e inizi di gruppo", () => {
    const layout = layoutTable(PIADINE_TABLE);
    expect(summary(layout)).toEqual([
      ["i0", "c1x4", "c2x4", "c6x11"],
      ["i1"],
      ["i2"],
      ["i3"],
      ["i4", "c3x3", "gap3/1"],
      ["i5"],
      ["i6"],
      ["i7", "gap1/1", "c4x2"],
      ["i8", "gap1/1"],
      ["i9", "gap1/1", "c5x1"],
      ["i10", "gap1/2"],
    ]);
    expect(layout.rows.flatMap((r, i) => (r.groupStart ? [i] : []))).toEqual([4, 7, 9, 10]);
    expect(layout.header.map((p) => p.label)).toEqual(["Mentre marina", "Cottura", "Servire"]);
    assertFullGrid(layout);
  });

  it("piadine compatta: ingredienti della stessa cella in una riga", () => {
    const layout = layoutTable(PIADINE_TABLE, { compact: true });
    expect(summary(layout)).toEqual([
      ["i0+1+2+3", "c1x1", "c2x1", "c6x5"],
      ["i4+5+6", "c3x1", "gap1/1"],
      ["i7+8", "gap1/1", "c4x1"],
      ["i9", "gap1/1", "c5x1"],
      ["i10", "gap1/2"],
    ]);
    expect(layout.rows.map((r) => r.groupStart)).toEqual([false, true, true, true, true]);
    assertFullGrid(layout);
  });

  it("ricetta di un solo passaggio: una fase, una cella finale", () => {
    const layout = layoutTable({
      phases: [{ label: "Mescolare", minutes: null }],
      cells: [{ id: "c1", text: "Mescolare tutto", phase: 0, inputs: ["i0", "i1"] }],
    });
    expect(summary(layout)).toEqual([["i0", "c1x2"], ["i1"]]);
    expect(layout.rows.some((r) => r.groupStart)).toBe(false);
    assertFullGrid(layout);
  });
});
