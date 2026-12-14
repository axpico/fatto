import { describe, expect, it } from "vitest";
import { validateTable } from "@/lib/recipeTable/validate";
import type { RecipeTable } from "@/lib/recipeTable/schema";
import { PIADINE_INGREDIENTS, PIADINE_TABLE } from "@/lib/recipeTable/fixtures";

const N = PIADINE_INGREDIENTS.length;
const withCells = (cells: RecipeTable["cells"], phases = PIADINE_TABLE.phases): RecipeTable => ({ phases, cells });
const replaceCell = (id: string, patch: Partial<RecipeTable["cells"][number]>) =>
  withCells(PIADINE_TABLE.cells.map((c) => (c.id === id ? { ...c, ...patch } : c)));

describe("validateTable", () => {
  it("accetta la tabella delle piadine", () => {
    expect(validateTable(PIADINE_TABLE, N)).toBeNull();
  });

  it("rifiuta un ingrediente mancante", () => {
    expect(validateTable(replaceCell("c4", { inputs: ["i7"] }), N)).toMatch(/non usati: i8/);
  });

  it("rifiuta un ingrediente usato due volte", () => {
    expect(validateTable(replaceCell("c4", { inputs: ["i7", "i8", "i0"] }), N)).toMatch(/più di una volta: i0/);
  });

  it("rifiuta due celle finali", () => {
    const table = replaceCell("c6", { inputs: ["c2", "c4", "c5", "i10"] });
    expect(validateTable(table, N)).toMatch(/esattamente una cella finale, trovate 2/);
  });

  it("rifiuta un figlio nella stessa fase del genitore", () => {
    expect(validateTable(replaceCell("c1", { phase: 1 }), N)).toMatch(/c1 deve stare in una fase precedente a c2/);
  });

  it("rifiuta un ciclo", () => {
    const table = withCells(
      [
        { id: "c1", text: "a", phase: 0, inputs: ["i0", "c2"] },
        { id: "c2", text: "b", phase: 0, inputs: ["i1", "c1"] },
      ],
      [{ label: "x", minutes: null }],
    );
    expect(validateTable(table, 2)).not.toBeNull();
  });

  it("rifiuta 5 fasi", () => {
    const phases = Array.from({ length: 5 }, (_, i) => ({ label: `f${i}`, minutes: null }));
    expect(validateTable({ ...PIADINE_TABLE, phases }, N)).toMatch(/troppe fasi: 5/);
  });

  it("rifiuta la cella finale fuori dall'ultima fase e riferimenti sconosciuti", () => {
    const phases = [...PIADINE_TABLE.phases, { label: "Dopo", minutes: null }];
    expect(validateTable({ ...PIADINE_TABLE, phases }, N)).toMatch(/ultima fase/);
    expect(validateTable(replaceCell("c4", { inputs: ["i7", "i8", "c9"] }), N)).toMatch(/sconosciuto in c4: c9/);
    expect(validateTable(replaceCell("c4", { inputs: ["i7", "i8", "i42"] }), N)).toMatch(/inesistente: i42/);
  });
});
