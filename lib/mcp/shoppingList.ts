import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";

type Ing = { name: string; quantity: number | null; unit: string | null; optional: boolean };
export type ShoppingRecipe = { title: string; servingsBase: number; servings: number; ingredients: Ing[] };
export type ShoppingItem = { name: string; quantity: number | null; unit: string | null; optional: boolean; recipes: string[] };

/** Ingredienti di più ricette, scalati alle porzioni scelte e sommati per nome+unità. */
export function buildShoppingList(recipes: ShoppingRecipe[], metric: boolean): ShoppingItem[] {
  const byKey = new Map<string, ShoppingItem>();
  for (const r of recipes) {
    for (const ing of r.ingredients) {
      const scaled = scaleQuantity(ing.quantity, r.servingsBase, r.servings);
      const { quantity, unit } = scaled == null ? { quantity: null, unit: ing.unit } : applyUnitPreference(scaled, ing.unit, metric, ing.name);
      const key = `${ing.name.trim().toLowerCase()}|${unit?.trim().toLowerCase() ?? ""}`;
      const item = byKey.get(key);
      if (!item) {
        byKey.set(key, { name: ing.name.trim(), quantity, unit, optional: ing.optional, recipes: [r.title] });
        continue;
      }
      // una quantità "q.b." (null) resta q.b.: sommarla a un numero inventerebbe un dato
      item.quantity = item.quantity == null || quantity == null ? null : Math.round((item.quantity + quantity) * 100) / 100;
      item.optional &&= ing.optional;
      if (!item.recipes.includes(r.title)) item.recipes.push(r.title);
    }
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, "it"));
}
