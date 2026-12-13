import { ListOrdered } from "lucide-react";
import { StepRows } from "@/components/StepRows";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function StepsSection({
  value,
  onChange,
}: {
  value: RecipeFormData["steps"];
  onChange: (v: RecipeFormData["steps"]) => void;
}) {
  return (
    <FormSection title="Passaggi" icon={ListOrdered}>
      <StepRows value={value} onChange={onChange} />
    </FormSection>
  );
}
