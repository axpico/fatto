import Link from "next/link";
import { Star, Timer } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { buttonClasses } from "@/components/ui/Button";
import { UploadedImage } from "@/components/UploadedImage";
import { FavoriteButton } from "@/components/FavoriteButton";
import { formatDate, formatRelativeDate } from "@/lib/formatDate";

export type RecipeCardData = {
  id: string;
  title: string;
  description?: string | null;
  photoUrl: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  tags: { id: string; name: string }[];
  favorite: boolean;
  timesCooked?: number;
  avgRating?: number | null;
  lastCookedAt?: string | null;
};

function cookStatsParts(recipe: RecipeCardData): string[] {
  if (!recipe.timesCooked) return [];
  const parts = [`cucinata ${recipe.timesCooked} ${recipe.timesCooked === 1 ? "volta" : "volte"}`];
  if (recipe.lastCookedAt) parts.push(`ultima volta ${formatRelativeDate(recipe.lastCookedAt)}`);
  return parts;
}

// Dot-separated list of strings, e.g. "20 min · antipasti · cucinata 3 volte" — used for both the
// time/tags line and the cook-stats line.
function DotList({ items }: { items: string[] }) {
  return (
    <>
      {items.map((text) => (
        <span key={text} className="before:mr-2 before:content-['·'] first:before:hidden">
          {text}
        </span>
      ))}
    </>
  );
}

const overlayFavoriteClasses =
  buttonClasses("overlay", "icon", "absolute right-3 top-3 z-10");

// The whole card is clickable through a stretched link laid over it; the favorite button sits
// above it (z-10) as a sibling — a <button> nested inside an <a> is invalid HTML and confuses
// screen readers.
function CardLink({ recipe }: { recipe: RecipeCardData }) {
  return (
    <Link
      href={`/recipes/${recipe.id}`}
      aria-label={recipe.title}
      className="absolute inset-0 z-[1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hour-mark"
    />
  );
}

function metaLine(recipe: RecipeCardData, max = 2) {
  const totalTime = (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);
  const parts = recipe.tags.slice(0, max).map((t) => t.name);
  return { totalTime, parts };
}

function CookStatsLine({ recipe, className }: { recipe: RecipeCardData; className?: string }) {
  const cookParts = cookStatsParts(recipe);
  if (cookParts.length === 0) return null;
  return (
    <div className={`data flex flex-wrap items-center gap-x-2 gap-y-0.5 ${className ?? ""}`}>
      {recipe.avgRating != null && (
        <span className="inline-flex items-center gap-1">
          <Icon icon={Star} size="sm" className="fill-current" /> {recipe.avgRating.toFixed(1)}
        </span>
      )}
      <DotList items={cookParts} />
    </div>
  );
}

// Title + meta on a flat hour-colored band at the foot of the photo (no scrim gradient: the band
// itself carries the contrast).
export function Overlay({ recipe, big = false }: { recipe: RecipeCardData; big?: boolean }) {
  const { totalTime, parts } = metaLine(recipe, big ? 3 : 1);
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 bg-hour-bg p-3 text-hour-ink sm:p-4">
      <h3
        className={`font-display uppercase leading-[0.9] ${big ? "text-3xl sm:text-4xl" : "line-clamp-2 text-xl"}`}
        style={{ fontStretch: "68%", fontWeight: 800 }}
      >
        {recipe.title}
      </h3>
      <div className="data flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {totalTime > 0 && <span>{totalTime} min</span>}
        <DotList items={parts} />
      </div>
      <CookStatsLine recipe={recipe} />
    </div>
  );
}

export function NoPhoto({ recipe, tall, big = false }: { recipe: RecipeCardData; tall?: boolean; big?: boolean }) {
  const { totalTime, parts } = metaLine(recipe, big ? 3 : 1);
  return (
    <div className={`flex ${tall ? "flex-col" : ""} h-full w-full items-start justify-end gap-2 bg-surface-secondary p-3 sm:p-4`}>
      <h3
        className={`font-display uppercase leading-[0.9] text-foreground ${big ? "text-4xl sm:text-5xl" : "text-2xl"}`}
        style={{ fontStretch: "68%", fontWeight: 800 }}
      >
        {recipe.title}
      </h3>
      <div className="data flex flex-wrap items-center gap-x-2 gap-y-0.5 text-muted-foreground">
        {totalTime > 0 && <span>{totalTime} min</span>}
        <DotList items={parts} />
      </div>
      <CookStatsLine recipe={recipe} className="text-muted-foreground" />
    </div>
  );
}

export function RecipeCard({
  recipe,
  variant = "list",
}: {
  recipe: RecipeCardData;
  variant?: "list" | "grid" | "featured";
}) {
  // flat tile: 1px border, no radius, no shadow
  if (variant !== "list") {
    return (
      <div className="relative aspect-[4/5] h-full overflow-hidden border border-border transition-[border-color] duration-200 hover:border-border-strong">
        {recipe.photoUrl ? (
          <>
            <UploadedImage filename={recipe.photoUrl} alt={recipe.title} className="absolute inset-0 h-full w-full object-cover" />
            <Overlay recipe={recipe} />
          </>
        ) : (
          <NoPhoto recipe={recipe} tall />
        )}
        <CardLink recipe={recipe} />
        <FavoriteButton recipeId={recipe.id} initialFavorite={recipe.favorite} className={overlayFavoriteClasses} />
      </div>
    );
  }

  // list — index row: square thumb, title, minutes, last cooked date
  const totalTime = (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);
  return (
    <div className="relative flex items-center gap-3 border-b border-border py-2 transition-colors hover:bg-surface-secondary">
      {recipe.photoUrl ? (
        <UploadedImage filename={recipe.photoUrl} alt="" className="h-12 w-12 shrink-0 object-cover" />
      ) : (
        <div className="h-12 w-12 shrink-0 bg-surface-secondary" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base font-bold text-foreground">{recipe.title}</h3>
        <p className="data flex gap-x-3 text-muted-foreground">
          {totalTime > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap">
              <Icon icon={Timer} size="sm" /> {totalTime} min
            </span>
          )}
          <span className="truncate">{recipe.lastCookedAt ? formatDate(recipe.lastCookedAt) : "mai cucinata"}</span>
        </p>
      </div>
      <CardLink recipe={recipe} />
      <FavoriteButton recipeId={recipe.id} initialFavorite={recipe.favorite} className={buttonClasses("ghost", "icon", "relative z-10")} />
    </div>
  );
}
