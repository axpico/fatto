import { describe, expect, it } from "vitest";
import { fallbackTable } from "@/lib/recipeTable/fallback";

const ing = (...names: string[]) => names.map((name) => ({ name }));
const step = (instruction: string, timerMinutes: number | null = null) => ({ instruction, timerMinutes });

describe("fallbackTable", () => {
  it("catena lineare: ogni ingrediente entra al primo passaggio che lo nomina", () => {
    const table = fallbackTable(ing("farina", "uova", "zucchero", "sale"), [
      step("Impastare farina e uova"),
      step("Aggiungere lo zucchero", 5),
      step("Cuocere in forno", 20),
    ]);
    expect(table).toEqual({
      phases: [
        { label: "Passo 1", minutes: null },
        { label: "Passo 2", minutes: 5 },
        { label: "Passo 3", minutes: 20 },
      ],
      cells: [
        // "sale" non è mai nominato: entra nel primo passaggio
        { id: "c1", text: "Impastare farina e uova", phase: 0, inputs: ["i0", "i1", "i3"] },
        { id: "c2", text: "Aggiungere lo zucchero", phase: 1, inputs: ["c1", "i2"] },
        { id: "c3", text: "Cuocere in forno", phase: 2, inputs: ["c2"] },
      ],
    });
  });

  it("i passaggi iniziali senza ingredienti si uniscono al primo che ne ha", () => {
    const table = fallbackTable(ing("pasta"), [step("Portare a bollore l'acqua"), step("Buttare la pasta", 10)]);
    expect(table?.cells).toEqual([
      { id: "c1", text: "Portare a bollore l'acqua Buttare la pasta", phase: 0, inputs: ["i0"] },
    ]);
    expect(table?.phases).toEqual([{ label: "Passo 2", minutes: 10 }]);
  });

  it("null senza passaggi o senza ingredienti", () => {
    expect(fallbackTable([], [step("x")])).toBeNull();
    expect(fallbackTable(ing("pasta"), [])).toBeNull();
  });
});
