import { ShoppingBasket } from "lucide-react";
import { IngredientRows } from "@/components/IngredientRows";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function IngredientsSection({
  value,
  onChange,
}: {
  value: RecipeFormData["ingredients"];
  onChange: (v: RecipeFormData["ingredients"]) => void;
}) {
  return (
    <FormSection title="Ingredienti" icon={ShoppingBasket}>
      <IngredientRows value={value} onChange={onChange} />
    </FormSection>
  );
}
