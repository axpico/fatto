import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { BookOpen, Plus, Search, Star } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TonightPick, type TonightCandidate } from "@/components/TonightPick";
import { RecipeList } from "@/components/RecipeList";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClasses } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SortFilterBar } from "@/components/SortFilterBar";
import { computeCookStats, compareBySort, parseRecipeSort, RECIPE_SORTS, type RecipeSort } from "@/lib/recipeStats";

function homeHref(sort: RecipeSort, favoritesOnly: boolean) {
  const params = new URLSearchParams();
  if (sort !== "recent") params.set("sort", sort);
  if (favoritesOnly) params.set("favorites", "1");
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; favorites?: string }>;
}) {
  const user = await requireUser();
  const { sort: rawSort, favorites: rawFavorites } = await searchParams;
  const sort = parseRecipeSort(rawSort);
  const favoritesOnly = rawFavorites === "1";

  // all recipes, unfiltered: tonight's candidates must not depend on the favorites filter
  const raw = await prisma.recipe.findMany({
    include: {
      tags: true,
      favorites: { where: { userId: user.id }, select: { id: true } },
      cookLogs: { select: { rating: true, cookedAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const withStats = raw.map((r) => ({ ...r, favorite: r.favorites.length > 0, ...computeCookStats(r.cookLogs) }));
  const listed = favoritesOnly ? withStats.filter((r) => r.favorite) : withStats;
  const sorted = sort === "recent" ? listed : [...listed].sort((a, b) => compareBySort(sort, a, b));
  const recipes = sorted.map((r) => ({ ...r, lastCookedAt: r.lastCookedAt?.toISOString() ?? null }));

  // candidates: not cooked in the last 14 days; if that leaves nothing, everything
  const nowDate = new Date();
  const now = nowDate.getTime();
  const cutoff = now - 14 * 86_400_000;
  const fresh = withStats.filter((r) => !r.lastCookedAt || r.lastCookedAt.getTime() < cutoff);
  const candidates: TonightCandidate[] = (fresh.length > 0 ? fresh : withStats).map((r) => ({
    id: r.id,
    title: r.title,
    photoUrl: r.photoUrl,
    prepTimeMinutes: r.prepTimeMinutes,
    cookTimeMinutes: r.cookTimeMinutes,
    tags: r.tags.map((t) => ({ id: t.id, name: t.name })),
    daysSinceCooked: r.lastCookedAt ? Math.floor((now - r.lastCookedAt.getTime()) / 86_400_000) : null,
  }));

  // stabile per tutto il giorno (stesso seed finché la data a Roma non cambia), non ad ogni richiesta
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(nowDate);
  let seed = 0;
  for (let i = 0; i < today.length; i++) seed = (seed * 31 + today.charCodeAt(i)) >>> 0;
  const initialIndex = candidates.length > 0 ? seed % candidates.length : 0;

  return (
    <>
      {candidates.length > 0 && <TonightPick candidates={candidates} initialIndex={initialIndex} />}

      <div className="page-shell space-y-8">
        <section className="space-y-4" aria-labelledby="ricettario-title">
          <div className="page-header">
            <h2 id="ricettario-title" className="page-title">Il ricettario</h2>
            <Link href="/recipes/new" className={buttonClasses("primary", "sm")}>
              <Icon icon={Plus} size="sm" /> Nuova
            </Link>
          </div>

          {/* plain GET form: lands on /search?q=..., where the full filters live */}
          <form action="/search" role="search" className="relative">
            <Icon icon={Search} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              name="q"
              enterKeyHint="search"
              placeholder="Cerca una ricetta"
              aria-label="Cerca una ricetta"
              className="pl-10"
            />
          </form>

          <p className="data text-muted-foreground">
            {recipes.length} {recipes.length === 1 ? "ricetta" : "ricette"}
          </p>
          {(recipes.length > 0 || favoritesOnly) && (
            <SortFilterBar
              sorts={RECIPE_SORTS.map((s) => ({ value: s.value, label: s.label, href: homeHref(s.value, favoritesOnly) }))}
              activeSort={sort}
              favoriteHref={homeHref(sort, !favoritesOnly)}
              favoritesOnly={favoritesOnly}
            />
          )}
          {recipes.length === 0 ? (
            <EmptyState
              icon={favoritesOnly ? Star : BookOpen}
              title={favoritesOnly ? "Nessuna ricetta preferita" : "Nessuna ricetta ancora"}
              description={
                favoritesOnly
                  ? "Tocca la stella su una ricetta per aggiungerla qui."
                  : 'Aggiungine una dalla tab "Importa" o crea una ricetta manualmente.'
              }
              action={
                favoritesOnly ? (
                  <Link href={homeHref(sort, false)} className={buttonClasses("secondary", "sm")}>
                    Mostra tutte le ricette
                  </Link>
                ) : (
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/import" className={buttonClasses("primary", "sm")}><BookOpen className="h-4 w-4" aria-hidden="true" /> Importa una ricetta</Link>
                    <Link href="/recipes/new" className={buttonClasses("secondary", "sm")}><Icon icon={Plus} size="sm" /> Crea manualmente</Link>
                  </div>
                )
              }
            />
          ) : (
            <RecipeList recipes={recipes} alphabetical={sort === "alpha"} />
          )}
        </section>
      </div>
    </>
  );
}
