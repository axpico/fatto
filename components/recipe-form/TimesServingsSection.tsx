import { Timer } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function TimesServingsSection({
  form,
  set,
}: {
  form: RecipeFormData;
  set: <K extends keyof RecipeFormData>(key: K, value: RecipeFormData[K]) => void;
}) {
  return (
    <FormSection title="Porzioni e tempi" icon={Timer}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Input
          label="Porzioni base"
          id="servingsBase"
          type="number"
          inputMode="numeric"
          min={1}
          required
          value={form.servingsBase ?? ""}
          onChange={(e) => set("servingsBase", e.target.value ? Number(e.target.value) : null)}
        />
        <Input
          label="Prep. (min)"
          id="prepTimeMinutes"
          type="number"
          inputMode="numeric"
          min={0}
          value={form.prepTimeMinutes ?? ""}
          onChange={(e) => set("prepTimeMinutes", e.target.value ? Number(e.target.value) : null)}
        />
        <Input
          label="Cottura (min)"
          id="cookTimeMinutes"
          type="number"
          inputMode="numeric"
          min={0}
          value={form.cookTimeMinutes ?? ""}
          onChange={(e) => set("cookTimeMinutes", e.target.value ? Number(e.target.value) : null)}
        />
      </div>
    </FormSection>
  );
}
