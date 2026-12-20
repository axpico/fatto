import { describe, it, expect } from "vitest";
import { buildShoppingList } from "./shoppingList";

describe("buildShoppingList", () => {
  it("scales per recipe and sums the same ingredient+unit", () => {
    const list = buildShoppingList(
      [
        { title: "A", servingsBase: 2, servings: 4, ingredients: [{ name: "Uova", quantity: 2, unit: null, optional: false }, { name: "Sale", quantity: null, unit: null, optional: false }] },
        { title: "B", servingsBase: 4, servings: 4, ingredients: [{ name: "uova ", quantity: 1, unit: null, optional: true }, { name: "Farina", quantity: 100, unit: "g", optional: false }] },
      ],
      false,
    );
    expect(list).toEqual([
      { name: "Farina", quantity: 100, unit: "g", optional: false, recipes: ["B"] },
      { name: "Sale", quantity: null, unit: null, optional: false, recipes: ["A"] },
      { name: "Uova", quantity: 5, unit: null, optional: false, recipes: ["A", "B"] },
    ]);
  });
  it("keeps q.b. when one side has no quantity", () => {
    const list = buildShoppingList(
      [
        { title: "A", servingsBase: 1, servings: 1, ingredients: [{ name: "Olio", quantity: 10, unit: "ml", optional: false }] },
        { title: "B", servingsBase: 1, servings: 1, ingredients: [{ name: "Olio", quantity: null, unit: "ml", optional: false }] },
      ],
      false,
    );
    expect(list[0].quantity).toBeNull();
  });
});
