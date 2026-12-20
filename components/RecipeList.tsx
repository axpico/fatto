"use client";

import { LayoutGrid, List as ListIcon } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { RecipeCard, type RecipeCardData } from "@/components/RecipeCard";
import { useLocalStorageSync } from "@/lib/useLocalStorageSync";
import { useHiddenRecipes } from "@/lib/pendingDeletes";

export const VIEW_STORAGE_KEY = "fatto-recipe-view";
export const VIEW_EVENT = "fatto-recipe-view-change";
type View = "list" | "grid";

export function resolveRecipeView(stored: string | null): View {
  return stored === "grid" ? "grid" : "list";
}

// "È" and "è" file under E; digits and symbols under "#"
function initialOf(title: string) {
  const c = title.trim().normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

function groupByInitial(recipes: RecipeCardData[]) {
  const sorted = [...recipes].sort((a, b) => a.title.localeCompare(b.title, "it"));
  const groups: { initial: string; items: RecipeCardData[] }[] = [];
  for (const r of sorted) {
    const initial = initialOf(r.title);
    const last = groups[groups.length - 1];
    if (last?.initial === initial) last.items.push(r);
    else groups.push({ initial, items: [r] });
  }
  return groups;
}

// `alphabetical`: the index view files recipes A-Z under big initials. With any other sort the
// page's order matters more than the alphabet, so the rows stay flat in that order.
// `view` pins one rendering regardless of the stored choice (the /dev/stati catalog shows both at once).
export function RecipeList({
  recipes,
  alphabetical = true,
  view: pinnedView,
}: {
  recipes: RecipeCardData[];
  alphabetical?: boolean;
  view?: View;
}) {
  const [storedView, setView] = useLocalStorageSync(VIEW_STORAGE_KEY, VIEW_EVENT, resolveRecipeView, "list");
  const view = pinnedView ?? storedView;
  const hidden = useHiddenRecipes();
  const visible = hidden.size ? recipes.filter((r) => !hidden.has(r.id)) : recipes;

  function select(next: View) {
    setView(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end gap-1" role="group" aria-label="Tipo di vista">
        {([
          ["list", ListIcon, "Vista elenco"],
          ["grid", LayoutGrid, "Vista griglia"],
        ] as const).map(([value, glyph, label]) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            aria-pressed={view === value}
            onClick={() => select(value)}
            className={`flex h-10 w-10 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hour-mark ${
              view === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-surface-secondary"
            }`}
          >
            <Icon icon={glyph} size="sm" />
          </button>
        ))}
      </div>

      {view === "grid" ? (
        <div className="grid grid-cols-2 gap-px sm:grid-cols-3">
          {visible.map((recipe) => (
            <div key={recipe.id}>
              <RecipeCard recipe={recipe} variant="grid" />
            </div>
          ))}
        </div>
      ) : alphabetical ? (
        <div className="dim-night">
          {groupByInitial(visible).map((g) => (
            <section key={g.initial} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 border-t-2 border-foreground pt-1">
              <h3 className="font-display text-5xl uppercase leading-none text-foreground" style={{ fontStretch: "68%", fontWeight: 800 }}>
                {g.initial}
              </h3>
              <div>
                {g.items.map((recipe) => (
                  <RecipeCard key={recipe.id} recipe={recipe} variant="list" />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="dim-night border-t-2 border-foreground">
          {visible.map((recipe) => (
            <RecipeCard key={recipe.id} recipe={recipe} variant="list" />
          ))}
        </div>
      )}
    </div>
  );
}
