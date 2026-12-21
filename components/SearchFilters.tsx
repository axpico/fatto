"use client";

import type { ReactNode } from "react";
import { ShoppingBasket, Star, Timer } from "lucide-react";
import { Mestolo } from "@/components/icons";
import { Icon } from "@/components/ui/Icon";
import { TagFilterPanel } from "@/components/TagFilterPanel";
import { Select } from "@/components/ui/Select";
import { pillButtonClasses } from "@/components/ui/Badge";
import { ChipInput } from "@/components/ui/ChipInput";
import { TIME_OPTIONS } from "@/lib/timeOptions";
import { RECIPE_SORTS, type RecipeSort } from "@/lib/recipeStats";

export type SearchTag = { id: string; name: string };
export type TagMode = "all" | "any";
export type Sort = "relevance" | "best-match" | RecipeSort;

const RATING_OPTIONS = [3, 4, 5];
const SERVINGS_OPTIONS = [2, 4, 6];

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

// one compact line per filter: label on the left, pills on the right
function FilterRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[11rem_1fr] sm:items-center">
      <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

// toggle pills for one value; a value from the URL that matches no pill still shows in the active-filter chips
function Pills({ options, value, onChange, format = String }: { options: number[]; value: string; onChange: (v: string) => void; format?: (v: number) => string }) {
  return options.map((v) => (
    <button
      key={v}
      type="button"
      aria-pressed={value === String(v)}
      onClick={() => onChange(value === String(v) ? "" : String(v))}
      className={pillButtonClasses(value === String(v))}
    >
      <span className="data">{format(v)}</span>
    </button>
  ));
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
    <div className="space-y-5">
      <TagFilterPanel
        tags={p.tags}
        selectedTagIds={p.selectedTagIds}
        tagMode={p.tagMode}
        onToggleTag={p.onToggleTag}
        onModeChange={p.onTagModeChange}
      />

      <FilterRow label={<><Icon icon={ShoppingBasket} size="sm" /> Ingredienti in casa</>}>
        <div className="w-full">
          <ChipInput
            value={p.ingredients}
            onChange={p.onIngredientsChange}
            placeholder="Es. pomodoro, poi invio"
            normalize={(raw) => raw.trim().toLowerCase()}
            suggestions={p.ingredientSuggestions}
          />
        </div>
      </FilterRow>

      <FilterRow label={<><Icon icon={Timer} size="sm" /> Prep. entro</>}>
        <Pills options={TIME_OPTIONS} value={p.prepMax} onChange={p.onPrepMaxChange} format={(v) => `${v} min`} />
      </FilterRow>

      <FilterRow label={<><Icon icon={Timer} size="sm" /> Cottura entro</>}>
        <Pills options={TIME_OPTIONS} value={p.cookMax} onChange={p.onCookMaxChange} format={(v) => `${v} min`} />
      </FilterRow>

      <FilterRow label={<><Icon icon={Mestolo} size="sm" /> Porzioni almeno</>}>
        <Pills options={SERVINGS_OPTIONS} value={p.servingsMin} onChange={p.onServingsMinChange} />
      </FilterRow>

      <FilterRow label={<><Icon icon={Star} size="sm" /> Valutazione</>}>
        <Pills options={RATING_OPTIONS} value={p.ratingMin} onChange={p.onRatingMinChange} format={(v) => `${v}+`} />
        <button
          type="button"
          aria-pressed={p.favoritesOnly}
          onClick={() => p.onFavoritesOnlyChange(!p.favoritesOnly)}
          className={pillButtonClasses(p.favoritesOnly)}
        >
          Solo preferiti
        </button>
      </FilterRow>
    </div>
  );
}
