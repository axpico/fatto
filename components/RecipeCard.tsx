import Link from "next/link";
import { Star, Timer } from "lucide-react";
import { Pentola } from "@/components/icons";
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
        <span key={text} className="min-w-0 max-w-full truncate before:mr-2 before:content-['·'] first:before:hidden">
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

// Tiles keep meta on one line (`wrap` false) so a tall band never climbs over the favorite button;
// the featured/wheel card has room to wrap.
function lineClasses(wrap: boolean) {
  return `data flex min-w-0 items-center gap-x-2 ${wrap ? "flex-wrap gap-y-0.5" : "flex-nowrap overflow-hidden whitespace-nowrap"}`;
}

function CookStatsLine({ recipe, wrap = false }: { recipe: RecipeCardData; wrap?: boolean }) {
  const cookParts = cookStatsParts(recipe);
  if (cookParts.length === 0) return null;
  return (
    <div className={lineClasses(wrap)}>
      {recipe.avgRating != null && (
        <span className="inline-flex shrink-0 items-center gap-1">
          <Icon icon={Star} size="sm" className="fill-current" /> {recipe.avgRating.toFixed(1)}
        </span>
      )}
      <DotList items={cookParts} />
    </div>
  );
}

function MetaLine({ recipe, big }: { recipe: RecipeCardData; big: boolean }) {
  const { totalTime, parts } = metaLine(recipe, big ? 3 : 1);
  return (
    <div className={lineClasses(big)}>
      {totalTime > 0 && <span className="shrink-0">{totalTime} min</span>}
      <DotList items={parts} />
    </div>
  );
}

// overflow-wrap:anywhere: one unbroken word (a pasted URL, a compound name) wraps instead of being cut
const titleClasses = "font-display uppercase leading-[0.9] [overflow-wrap:anywhere]";

// Title + meta on a flat hour-colored band at the foot of the photo (no scrim gradient: the band
// itself carries the contrast). The hairline on top keeps the band's edge visible on a photo of
// the same color as the band.
export function Overlay({ recipe, big = false }: { recipe: RecipeCardData; big?: boolean }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 border-t border-hour-ink/25 bg-hour-bg p-3 text-hour-ink sm:p-4">
      <h3
        className={`${titleClasses} ${big ? "line-clamp-4 text-3xl sm:text-4xl" : "line-clamp-2 text-xl"}`}
        style={{ fontStretch: "68%", fontWeight: 800 }}
      >
        {recipe.title}
      </h3>
      <MetaLine recipe={recipe} big={big} />
      <CookStatsLine recipe={recipe} wrap={big} />
    </div>
  );
}

// The pot marks "no photo" (so it never reads as a photo that happens to match the band) and holds
// the top row beside the favorite button, so a long title can't slide under it.
export function NoPhoto({ recipe, tall, big = false }: { recipe: RecipeCardData; tall?: boolean; big?: boolean }) {
  return (
    <div className={`hour-tile flex ${tall ? "flex-col" : ""} h-full w-full min-w-0 items-start justify-end gap-2 overflow-hidden bg-hour-bg p-3 text-hour-ink sm:p-4`}>
      {tall && (
        <div className="mb-auto flex min-h-11 shrink-0 items-center" aria-hidden="true">
          <Icon icon={Pentola} size="lg" className="opacity-35" />
        </div>
      )}
      <h3
        className={`${titleClasses} min-w-0 max-w-full ${big ? "line-clamp-5 text-4xl sm:text-5xl" : "line-clamp-4 text-2xl"}`}
        style={{ fontStretch: "68%", fontWeight: 800 }}
      >
        {recipe.title}
      </h3>
      <div className="w-full min-w-0"><MetaLine recipe={recipe} big={big} /></div>
      <div className="w-full min-w-0"><CookStatsLine recipe={recipe} wrap={big} /></div>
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
