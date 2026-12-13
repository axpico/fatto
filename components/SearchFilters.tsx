"use client";

import { ShoppingBasket, Star, Timer } from "lucide-react";
import { Mestolo } from "@/components/icons";
import { Icon } from "@/components/ui/Icon";
import { TagFilterPanel } from "@/components/TagFilterPanel";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { pillButtonClasses } from "@/components/ui/Badge";
import { ChipInput } from "@/components/ui/ChipInput";
import { TIME_OPTIONS } from "@/lib/timeOptions";
import { RECIPE_SORTS, type RecipeSort } from "@/lib/recipeStats";

export type SearchTag = { id: string; name: string };
export type TagMode = "all" | "any";
export type Sort = "relevance" | "best-match" | RecipeSort;

const RATING_OPTIONS = [3, 4, 5];

const sortOptions: { value: Sort; label: string }[] = [
  { value: "relevance", label: "Rilevanza" },
  { value: "best-match", label: "Miglior abbinamento" },
  ...RECIPE_SORTS,
];

export function SortSelect({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  return (
    <Select
      aria-label="Ordina per"
      value={value}
      onChange={(e) => onChange(e.target.value as Sort)}
      className="w-auto min-h-9 py-1 text-sm"
    >
      {sortOptions.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </Select>
  );
}

// tempo massimo: toggle piatti + campo per minuti esatti
function TimeFilter({ label, exactLabel, value, onChange }: { label: string; exactLabel: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        <Icon icon={Timer} size="sm" /> {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {TIME_OPTIONS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === String(v)}
            onClick={() => onChange(value === String(v) ? "" : String(v))}
            className={pillButtonClasses(value === String(v))}
          >
            <span className="data">{v}</span>
          </button>
        ))}
      </div>
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="o minuti esatti"
        aria-label={exactLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export type SearchFiltersProps = {
  tags: SearchTag[];
  selectedTagIds: string[];
  tagMode: TagMode;
  onToggleTag: (id: string) => void;
  onTagModeChange: (mode: TagMode) => void;
  ingredients: string[];
  onIngredientsChange: (v: string[]) => void;
  ingredientSuggestions: string[];
  prepMax: string;
  onPrepMaxChange: (v: string) => void;
  cookMax: string;
  onCookMaxChange: (v: string) => void;
  servingsMin: string;
  onServingsMinChange: (v: string) => void;
  ratingMin: string;
  onRatingMinChange: (v: string) => void;
  favoritesOnly: boolean;
  onFavoritesOnlyChange: (v: boolean) => void;
};

export function SearchFilters(p: SearchFiltersProps) {
  return (
    <div className="space-y-6">
      <TagFilterPanel
        tags={p.tags}
        selectedTagIds={p.selectedTagIds}
        tagMode={p.tagMode}
        onToggleTag={p.onToggleTag}
        onModeChange={p.onTagModeChange}
      />

      <div>
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Icon icon={ShoppingBasket} size="sm" /> Cosa posso cucinare?
        </p>
        <p className="mb-3 text-sm text-muted-foreground">Aggiungi gli ingredienti che hai già a disposizione.</p>
        <ChipInput
          value={p.ingredients}
          onChange={p.onIngredientsChange}
          placeholder="Es. pomodoro, poi invio"
          normalize={(raw) => raw.trim().toLowerCase()}
          suggestions={p.ingredientSuggestions}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TimeFilter label="Prep. entro (min)" exactLabel="Prep. entro, minuti esatti" value={p.prepMax} onChange={p.onPrepMaxChange} />
        <TimeFilter label="Cottura entro (min)" exactLabel="Cottura entro, minuti esatti" value={p.cookMax} onChange={p.onCookMaxChange} />
        <Input
          label={
            <span className="flex items-center gap-1.5">
              <Icon icon={Mestolo} size="sm" /> Porzioni almeno
            </span>
          }
          type="number"
          min={1}
          placeholder="es. 4"
          value={p.servingsMin}
          onChange={(e) => p.onServingsMinChange(e.target.value)}
        />
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Icon icon={Star} size="sm" /> Valutazione minima
        </p>
        <div className="flex flex-wrap gap-2">
          {RATING_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={p.ratingMin === String(r)}
              onClick={() => p.onRatingMinChange(p.ratingMin === String(r) ? "" : String(r))}
              className={pillButtonClasses(p.ratingMin === String(r))}
            >
              {r}+
            </button>
          ))}
          <button
            type="button"
            aria-pressed={p.favoritesOnly}
            onClick={() => p.onFavoritesOnlyChange(!p.favoritesOnly)}
            className={pillButtonClasses(p.favoritesOnly)}
          >
            <Icon icon={Star} size="sm" /> Solo preferiti
          </button>
        </div>
      </div>
    </div>
  );
}
