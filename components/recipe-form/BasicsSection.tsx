import { FileText } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { FormSection } from "./FormSection";
import type { RecipeFormData } from "@/components/RecipeForm";

export function BasicsSection({
  form,
  set,
}: {
  form: RecipeFormData;
  set: <K extends keyof RecipeFormData>(key: K, value: RecipeFormData[K]) => void;
}) {
  return (
    <FormSection title="Base" icon={FileText}>
      <Input label="Titolo" id="title" type="text" required value={form.title} onChange={(e) => set("title", e.target.value)} />
      <Textarea
        label="Descrizione"
        id="description"
        value={form.description}
        onChange={(e) => set("description", e.target.value)}
        rows={2}
      />
      <Input
        label="Link fonte (opzionale)"
        id="sourceUrl"
        type="url"
        value={form.sourceUrl}
        onChange={(e) => set("sourceUrl", e.target.value)}
      />
      <Input
        label="Link video (opzionale)"
        id="videoUrl"
        type="url"
        placeholder="https://..."
        value={form.videoUrl}
        onChange={(e) => set("videoUrl", e.target.value)}
      />
    </FormSection>
  );
}
