"use client";

import { useCallback, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { RecipeForm, type RecipeFormData } from "@/components/RecipeForm";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { readErrorMessage } from "@/lib/clientFetch";

const LANGUAGES = [
  { code: "italiano", label: "Italiano" },
  { code: "inglese", label: "Inglese" },
  { code: "spagnolo", label: "Spagnolo" },
  { code: "francese", label: "Francese" },
  { code: "tedesco", label: "Tedesco" },
];

/** Review / translate / save step: the extracted (or manual) recipe in the form. */
export function ReviewStep({
  extracted: initialExtracted,
  manual,
  provider: initialProvider,
  warnings,
  onBack,
}: {
  extracted: Partial<RecipeFormData> | null;
  manual: Partial<RecipeFormData> | null;
  provider: string | null;
  warnings: string[];
  onBack: () => void;
}) {
  const [extracted, setExtracted] = useState(initialExtracted);
  const [provider, setProvider] = useState(initialProvider);
  const [error, setError] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState(LANGUAGES[0].code);
  const [translating, setTranslating] = useState(false);
  const [formKey, setFormKey] = useState(0);
  // latest RecipeForm state: translation works on what the user has edited, not the raw extraction
  const currentFormRef = useRef<RecipeFormData | null>(null);
  const handleFormChange = useCallback((form: RecipeFormData) => {
    currentFormRef.current = form;
  }, []);

  async function translate() {
    const current = currentFormRef.current ?? extracted;
    if (!current) return;
    setTranslating(true);
    setError(null);
    const ingredients = current.ingredients ?? [];
    const steps = current.steps ?? [];
    try {
      const res = await fetch("/api/import/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: current.title ?? "",
          description: current.description || null,
          ingredientNames: ingredients.map((i) => i.name),
          stepInstructions: steps.map((s) => s.instruction),
          equipment: current.equipment ?? [],
          tags: current.tags ?? [],
          targetLanguage,
        }),
      });
      if (!res.ok) {
        setError(await readErrorMessage(res, "Traduzione non riuscita"));
        return;
      }
      const data = await res.json();
      setProvider(data.provider ?? null);
      // remount the form on the translated copy of the *edited* state; the form stays
      // "unsaved" via unsavedFromStart, so the leave-guard still holds after the remount
      setExtracted({
        ...current,
        title: data.title,
        description: data.description ?? "",
        ingredients: ingredients.map((ing, i) => ({ ...ing, name: data.ingredientNames[i] })),
        steps: steps.map((step, i) => ({ ...step, instruction: data.stepInstructions[i] })),
        equipment: data.equipment,
        tags: data.tags,
      });
      setFormKey((k) => k + 1);
    } catch {
      setError("Connessione assente: traduzione non riuscita, riprova");
    } finally {
      setTranslating(false);
    }
  }

  return (
    <div className="page-shell pb-0">
      <div>
        <h1 className="page-title">{extracted ? "Rivedi e salva" : "Nuova ricetta"}</h1>
        {extracted && <p className="page-description">Controlla i dati estratti prima di salvare: l&apos;AI può sbagliare.</p>}
      </div>
      {(provider?.startsWith("openrouter") || provider === "groq") && extracted && (
        <ErrorBanner variant="warning" className="mt-4 flex items-start gap-2">
          <Icon icon={TriangleAlert} size="sm" className="mt-0.5" />
          <p>Estratto con un modello di fallback gratuito: rivedi i dati con particolare attenzione.</p>
        </ErrorBanner>
      )}
      {warnings.map((w) => (
        <ErrorBanner key={w} variant="warning" className="mt-4 flex items-start gap-2">
          <Icon icon={TriangleAlert} size="sm" className="mt-0.5" />
          <p>{w}</p>
        </ErrorBanner>
      ))}
      {extracted && (
        // compact inline row: translation keeps (and translates) the edits already made
        <div className="mt-4 flex items-center gap-2">
          <Select
            aria-label="Lingua di traduzione"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="w-auto min-w-36"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </Select>
          <Button type="button" variant="secondary" disabled={translating} onClick={translate}>
            {translating ? <Spinner /> : "Traduci"}
          </Button>
        </div>
      )}
      {error && <ErrorBanner className="mt-3">{error}</ErrorBanner>}
      <div className="mt-6">
        <RecipeForm
          key={formKey}
          initialData={extracted ?? manual ?? undefined}
          unsavedFromStart={!!extracted}
          onFormChange={handleFormChange}
          backLabel="Torna all'import"
          onBack={onBack}
        />
      </div>
    </div>
  );
}
