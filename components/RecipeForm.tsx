"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import type { IngredientRow } from "@/components/IngredientRows";
import type { StepRow } from "@/components/StepRows";
import { BasicsSection } from "@/components/recipe-form/BasicsSection";
import { PhotosSection } from "@/components/recipe-form/PhotosSection";
import { TimesServingsSection } from "@/components/recipe-form/TimesServingsSection";
import { IngredientsSection } from "@/components/recipe-form/IngredientsSection";
import { StepsSection } from "@/components/recipe-form/StepsSection";
import { TagsEquipmentSection } from "@/components/recipe-form/TagsEquipmentSection";
import { NutritionSection } from "@/components/recipe-form/NutritionSection";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { ConfirmDialog, type ConfirmDialogHandle } from "@/components/ui/ConfirmDialog";
import { readErrorMessage } from "@/lib/clientFetch";

type NutritionData = {
  caloriesKcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  sugarG: number | null;
  saturatedFatG: number | null;
  sodiumMg: number | null;
};

type GalleryImage =
  | { kind: "existing"; filename: string }
  | { kind: "new"; file: File; previewUrl: string };

export type RecipeFormData = {
  title: string;
  description: string;
  servingsBase: number | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  videoUrl: string;
  equipment: string[];
  nutrition: NutritionData;
  ingredients: IngredientRow[];
  steps: StepRow[];
  tags: string[];
  /** Prima foto = copertina (Recipe.photoUrl), le altre = galleria (RecipeImage). */
  photos: GalleryImage[];
};

const EMPTY_NUTRITION: NutritionData = {
  caloriesKcal: null,
  proteinG: null,
  carbsG: null,
  fatG: null,
  fiberG: null,
  sugarG: null,
  saturatedFatG: null,
  sodiumMg: null,
};

const EMPTY: RecipeFormData = {
  title: "",
  description: "",
  servingsBase: 4,
  prepTimeMinutes: null,
  cookTimeMinutes: null,
  sourceUrl: "",
  videoUrl: "",
  equipment: [],
  nutrition: EMPTY_NUTRITION,
  ingredients: [],
  steps: [],
  tags: [],
  photos: [],
};

export function RecipeForm({
  recipeId,
  initialData,
  backHref = "/",
  backLabel,
  onBack,
  unsavedFromStart = false,
  onFormChange,
}: {
  recipeId?: string;
  initialData?: Partial<RecipeFormData>;
  backHref?: string;
  backLabel?: string;
  /** Replaces navigation to backHref (e.g. the import page going back to its own input step). */
  onBack?: () => void;
  /** Treat the form as unsaved even before any edit (an AI import not yet saved). */
  unsavedFromStart?: boolean;
  onFormChange?: (form: RecipeFormData) => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState<RecipeFormData>({ ...EMPTY, ...initialData });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const backDialogRef = useRef<ConfirmDialogHandle>(null);

  // baseline snapshot for the unsaved-changes check below; frozen at mount (useState ignores
  // the initializer on later renders), safe to read during render unlike a ref
  const [initialForm] = useState(form);
  const formRef = useRef(form);
  useEffect(() => {
    formRef.current = form;
    onFormChange?.(form);
  }, [form, onFormChange]);
  const isDirty = unsavedFromStart || JSON.stringify(form) !== JSON.stringify(initialForm);

  useEffect(() => {
    // ponytail: only guards browser unload, not in-app navigation (see
    // handleBackClick below for the in-app case, via ConfirmDialog)
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (unsavedFromStart || JSON.stringify(formRef.current) !== JSON.stringify(initialForm)) {
        e.preventDefault();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [initialForm, unsavedFromStart]);

  // every section is on the page (no hidden panels), so the failing field can be focused right away
  function failValidation(message: string, focusId: string) {
    setError(message);
    document.getElementById(focusId)?.focus();
  }

  async function handleBackClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!isDirty && !onBack) return;
    e.preventDefault();
    if (isDirty && !(await backDialogRef.current?.open())) return;
    if (onBack) onBack();
    else router.push(backHref);
  }

  // Enter in a single-line field would submit the whole recipe mid-edit (mobile "Invio"):
  // only textareas (newline) and buttons keep their default Enter behavior
  function handleFormKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Enter") return;
    const target = e.target as HTMLElement;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLButtonElement) return;
    e.preventDefault();
  }

  function set<K extends keyof RecipeFormData>(key: K, value: RecipeFormData[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setNutrition<K extends keyof NutritionData>(key: K, value: NutritionData[K]) {
    setForm((f) => ({ ...f, nutrition: { ...f.nutrition, [key]: value } }));
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const additions: GalleryImage[] = Array.from(files).map((file) => ({
      kind: "new",
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setForm((f) => ({ ...f, photos: [...f.photos, ...additions] }));
  }

  function removePhoto(index: number) {
    setForm((f) => ({ ...f, photos: f.photos.filter((_, i) => i !== index) }));
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setForm((f) => {
      const target = index + direction;
      if (target < 0 || target >= f.photos.length) return f;
      const photos = [...f.photos];
      [photos[index], photos[target]] = [photos[target], photos[index]];
      return { ...f, photos };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!form.title.trim()) {
      failValidation("Titolo obbligatorio", "title");
      return;
    }
    if (!form.servingsBase || form.servingsBase < 1) {
      failValidation("Porzioni obbligatorie", "servingsBase");
      return;
    }
    for (const [field, label] of [["sourceUrl", "Link fonte"], ["videoUrl", "Link video"]] as const) {
      if (form[field].trim() && !URL.canParse(form[field].trim())) {
        failValidation(`${label} non valido`, field);
        return;
      }
    }
    // blank rows (added and never filled) are dropped; a quantity without a name is a mistake
    const isBlank = (i: RecipeFormData["ingredients"][number]) => !i.name.trim() && i.quantity == null && !i.unit?.trim();
    const ingredients = form.ingredients.filter((i) => !isBlank(i));
    // index in the visible list (blank rows included) so the number matches what the user sees
    const namelessIndex = form.ingredients.findIndex((i) => !isBlank(i) && !i.name.trim());
    if (namelessIndex !== -1) {
      failValidation(`Manca il nome dell'ingrediente n. ${namelessIndex + 1}`, `ingredient-name-${namelessIndex}`);
      return;
    }
    const steps = form.steps.filter((s) => s.instruction.trim() || s.imageFile || s.imageFilename);

    setSaving(true);
    setError(null);

    const body = new FormData();
    body.set("title", form.title);
    body.set("description", form.description);
    body.set("servingsBase", String(form.servingsBase ?? ""));
    body.set("prepTimeMinutes", form.prepTimeMinutes != null ? String(form.prepTimeMinutes) : "");
    body.set("cookTimeMinutes", form.cookTimeMinutes != null ? String(form.cookTimeMinutes) : "");
    body.set("sourceUrl", form.sourceUrl);
    body.set("videoUrl", form.videoUrl);
    body.set("equipment", JSON.stringify(form.equipment));
    body.set("nutrition", JSON.stringify(form.nutrition));
    body.set("ingredients", JSON.stringify(ingredients));
    body.set(
      "steps",
      JSON.stringify(
        steps.map((s) => ({
          instruction: s.instruction,
          timerMinutes: s.timerMinutes,
          optional: s.optional,
          imageFilename: s.imageFilename,
        })),
      ),
    );
    steps.forEach((s, i) => {
      if (s.imageFile) body.append(`stepImage_${i}`, s.imageFile);
    });
    body.set("tags", JSON.stringify(form.tags));
    const [cover, ...gallery] = form.photos;
    if (cover?.kind === "new") body.set("photo", cover.file);
    else if (cover?.kind === "existing") body.set("existingPhotoUrl", cover.filename);
    body.set(
      "galleryExisting",
      JSON.stringify(gallery.filter((g) => g.kind === "existing").map((g) => g.filename)),
    );
    for (const item of gallery) {
      if (item.kind === "new") body.append("galleryPhotos", item.file);
    }

    let res: Response;
    try {
      res = await fetch(recipeId ? `/api/recipes/${recipeId}` : "/api/recipes", {
        method: recipeId ? "PATCH" : "POST",
        body,
      });
    } catch {
      setError("Connessione assente: la ricetta non è stata salvata, riprova");
      setSaving(false);
      return;
    }

    if (!res.ok) {
      setError(await readErrorMessage(res, "Errore durante il salvataggio"));
      setSaving(false);
      return;
    }

    const saved = await res.json();
    router.push(`/recipes/${saved.id}`);
    router.refresh();
  }

  return (
    // noValidate: validation is handleSubmit's job (it focuses the failing field itself)
    <form noValidate onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} className="space-y-6 pb-40">
      <Link
        href={backHref}
        onClick={handleBackClick}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <Icon icon={ArrowLeft} size="sm" /> {backLabel ?? (recipeId ? "Torna alla ricetta" : "Torna alle ricette")}
      </Link>
      <ConfirmDialog
        ref={backDialogRef}
        title="Uscire senza salvare?"
        description="Hai modifiche non salvate. Uscire senza salvare?"
        confirmLabel="Esci senza salvare"
      />

      {error && <ErrorBanner className="animate-[shake_400ms_ease-in-out]">{error}</ErrorBanner>}

      <BasicsSection form={form} set={set} />
      <PhotosSection photos={form.photos} onAdd={addPhotos} onRemove={removePhoto} onMove={movePhoto} />
      <TimesServingsSection form={form} set={set} />
      <IngredientsSection value={form.ingredients} onChange={(v) => set("ingredients", v)} />
      <StepsSection value={form.steps} onChange={(v) => set("steps", v)} />
      <TagsEquipmentSection form={form} set={set} />
      <NutritionSection value={form.nutrition} onChange={setNutrition} />

      <div className="fixed inset-x-0 bottom-16 z-10 [@media(max-height:500px)]:static border-t border-border-strong bg-background py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:bottom-0">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          <Button type="submit" size="lg" disabled={saving} className="w-full">
            <Icon icon={Check} size="md" />
            {saving ? "Salvataggio..." : "Salva ricetta"}
          </Button>
        </div>
      </div>
    </form>
  );
}
