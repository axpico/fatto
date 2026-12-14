import { beforeEach, describe, expect, it, vi } from "vitest";
import { PIADINE_INGREDIENTS, PIADINE_TABLE } from "@/lib/recipeTable/fixtures";

const runAiTaskMock = vi.fn();
vi.mock("@/lib/ai/runAiTask", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/ai/runAiTask")>()),
  runAiTask: (...args: unknown[]) => runAiTaskMock(...args),
}));

const { buildRecipeTable } = await import("@/lib/ai/recipeTable");
const { AiTaskError } = await import("@/lib/ai/runAiTask");

const input = {
  title: "Piadine di pollo con salsa rosa piccante",
  servings: 4,
  ingredients: PIADINE_INGREDIENTS.map((name, i) => ({ i, name, quantity: null, unit: null, optional: false })),
  steps: [{ n: 1, instruction: "Fare tutto", timerMinutes: null }],
};
const invalid = { ...PIADINE_TABLE, cells: PIADINE_TABLE.cells.slice(1) };
const ok = (result: unknown) => ({ result, provider: "test" });

describe("buildRecipeTable", () => {
  beforeEach(() => runAiTaskMock.mockReset());

  it("tabella valida al primo colpo", async () => {
    runAiTaskMock.mockResolvedValueOnce(ok(PIADINE_TABLE));
    await expect(buildRecipeTable(input)).resolves.toEqual(PIADINE_TABLE);
    expect(runAiTaskMock).toHaveBeenCalledTimes(1);
  });

  it("riprova una volta col motivo dell'errore", async () => {
    runAiTaskMock.mockResolvedValueOnce(ok(invalid)).mockResolvedValueOnce(ok(PIADINE_TABLE));
    await expect(buildRecipeTable(input)).resolves.toEqual(PIADINE_TABLE);
    expect(runAiTaskMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(runAiTaskMock.mock.calls[1][0]).erroreValidazione).toMatch(/riferimento sconosciuto/);
  });

  it("dopo due risposte non valide lancia AiTaskError", async () => {
    runAiTaskMock.mockResolvedValue(ok(invalid));
    await expect(buildRecipeTable(input)).rejects.toBeInstanceOf(AiTaskError);
    expect(runAiTaskMock).toHaveBeenCalledTimes(2);
  });
});
