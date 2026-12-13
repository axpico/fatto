import { Activity } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { NUTRITION_FIELDS } from "@/lib/nutrition";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function NutritionSection({
  value,
  onChange,
}: {
  value: RecipeFormData["nutrition"];
  onChange: (key: keyof RecipeFormData["nutrition"], v: number | null) => void;
}) {
  return (
    <FormSection title="Valori nutrizionali (per porzione)" icon={Activity}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {NUTRITION_FIELDS.map(({ key, label, unit }) => (
          <Input
            key={key}
            label={`${label} (${unit})`}
            id={`nutrition-${key}`}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value[key] ?? ""}
            onChange={(e) => onChange(key, e.target.value ? Number(e.target.value) : null)}
          />
        ))}
      </div>
    </FormSection>
  );
}
