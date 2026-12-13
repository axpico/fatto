import { Tag } from "lucide-react";
import { TagPicker } from "@/components/TagPicker";
import { EquipmentPicker } from "@/components/EquipmentPicker";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function TagsEquipmentSection({
  form,
  set,
}: {
  form: RecipeFormData;
  set: <K extends keyof RecipeFormData>(key: K, value: RecipeFormData[K]) => void;
}) {
  return (
    <FormSection title="Tag e attrezzatura" icon={Tag}>
      <div>
        <p className="mb-1 text-sm font-medium">Attrezzatura</p>
        <EquipmentPicker value={form.equipment} onChange={(v) => set("equipment", v)} />
      </div>
      <div>
        <p className="mb-1 text-sm font-medium">Tag</p>
        <TagPicker value={form.tags} onChange={(v) => set("tags", v)} />
      </div>
    </FormSection>
  );
}
