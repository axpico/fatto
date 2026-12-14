import { describe, it, expect } from "vitest";
import { ingredientsInStep } from "./stepIngredients";

const ing = (name: string) => ({ name });

describe("ingredientsInStep", () => {
  it("matches singular/plural and ignores case and accents", () => {
    const list = [ing("Patate"), ing("Olio extravergine"), ing("Caffè"), ing("Sale")];
    const found = ingredientsInStep("Aggiungi la patata e un filo d'OLIO, poi il caffe", list).map((i) => i.name);
    expect(found).toEqual(["Patate", "Olio extravergine", "Caffè"]);
  });

  it("matches the noun after di/d'/del", () => {
    const list = [ing("Petto di pollo"), ing("Spicchio d'aglio"), ing("Succo del limone"), ing("Sale")];
    const found = ingredientsInStep("Rosola il pollo con l'aglio, poi spremi il limone", list).map((i) => i.name);
    expect(found).toEqual(["Petto di pollo", "Spicchio d'aglio", "Succo del limone"]);
  });

  it("does not match words unrelated to the ingredient", () => {
    expect(ingredientsInStep("Mescola bene", [ing("Sale"), ing("Pepe")])).toEqual([]);
  });
});
