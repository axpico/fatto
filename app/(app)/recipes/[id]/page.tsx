import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CookingPot,
  ExternalLink,
  ListOrdered,
  Pencil,
  Printer,
  ShoppingBasket,
  Star,
  Timer,
  Video,
} from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { heroTitleSize } from "@/lib/heroTitle";
import { Mestolo, Pentola } from "@/components/icons";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ServingsAdjuster } from "@/components/ServingsAdjuster";
import { CookButton } from "@/components/CookButton";
import { RecipeStepsView } from "@/components/RecipeStepsView";
import { DeleteRecipeButton } from "@/components/DeleteRecipeButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { CookLogSection } from "@/components/CookLogSection";
import { StepImageThumb } from "@/components/StepImageThumb";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { formatDate, formatRelativeDate } from "@/lib/formatDate";
import { RecipePhotoCarousel } from "@/components/RecipePhotoCarousel";
import { NUTRITION_FIELDS as BASE_NUTRITION_FIELDS } from "@/lib/nutrition";
import { orderedIngredientsAndSteps } from "@/lib/recipeInclude";
import { computeCookStats } from "@/lib/recipeStats";

// ponytail: 60s di margine assorbe lo scarto tra createdAt (orologio DB) e updatedAt
// (orologio Prisma) su una riga appena creata; una modifica vera arriva quasi sempre dopo
const EDIT_THRESHOLD_MS = 60_000;

// stessi campi/ordine di lib/nutrition.ts: unità con spazio iniziale (qui {value}{unit} si
// scrivono senza spazio in JSX) e "di cui saturi" al posto di "Grassi saturi", perché qui il
// grasso saturo segue subito il grasso totale nella stessa lista invece che nel form dedicato
const NUTRITION_FIELDS = BASE_NUTRITION_FIELDS.map((field) => ({
  ...field,
  label: field.key === "saturatedFatG" ? "di cui saturi" : field.label,
  unit: ` ${field.unit}`,
}));

export default async function RecipeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ...orderedIngredientsAndSteps,
      tags: true,
      cookLogs: { orderBy: { cookedAt: "desc" }, include: { user: { select: { name: true } } } },
      images: { orderBy: { sortOrder: "asc" } },
      nutrition: true,
      createdBy: { select: { name: true } },
      favorites: { where: { userId: user.id }, select: { id: true } },
    },
  });

  if (!recipe) notFound();

  const stats = computeCookStats(recipe.cookLogs);
  // Set: i vecchi import video salvavano la copertina anche in galleria
  const photos = [...new Set([recipe.photoUrl, ...recipe.images.map((img) => img.filename)])].filter(
    (f): f is string => f != null,
  );

  const totalMinutes =
    recipe.prepTimeMinutes != null && recipe.cookTimeMinutes != null
      ? recipe.prepTimeMinutes + recipe.cookTimeMinutes
      : null;
  const lastCooked = recipe.cookLogs[0]?.cookedAt;
  const actionClasses = buttonClasses("secondary", "md");

  return (
    <div className="page-shell overflow-x-clip">
      <Link href="/" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <Icon icon={ArrowLeft} size="sm" /> Torna alle ricette
      </Link>
      {photos.length > 0 && (
        // full-bleed on phones (4/3); on desktop wider than the text column, centred (21/9).
        // The page-shell's overflow-x-clip swallows the scrollbar-width overshoot of w-screen.
        <div className="relative left-1/2 mb-4 aspect-[4/3] w-screen -translate-x-1/2 overflow-hidden border-y border-border sm:mb-0 sm:aspect-[21/9] sm:w-[min(100vw-2rem,64rem)] sm:border-x">
          <RecipePhotoCarousel photos={photos} title={recipe.title} />
        </div>
      )}
      {/* desktop: the solid band overlaps the photo's bottom edge, the text never sits on the photo */}
      <div className={`relative bg-background ${photos.length > 0 ? "sm:-mt-12 sm:pr-8 sm:pt-6" : ""}`}>
        <h1 className="text-hero [container-type:inline-size] [overflow-wrap:anywhere]"><span className="block" style={{ fontSize: heroTitleSize(recipe.title) }}>{recipe.title}</span></h1>
      </div>

      <p className="data mt-4 flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
        {recipe.prepTimeMinutes != null && (
          <span className="inline-flex items-center gap-1"><Icon icon={Timer} size="sm" /> Prep {recipe.prepTimeMinutes} min</span>
        )}
        {recipe.cookTimeMinutes != null && (
          <span className="inline-flex items-center gap-1"><Icon icon={Timer} size="sm" /> Cottura {recipe.cookTimeMinutes} min</span>
        )}
        {totalMinutes != null && (
          <span className="inline-flex items-center gap-1 text-foreground"><Icon icon={Timer} size="sm" /> Totale {totalMinutes} min</span>
        )}
        <span className="inline-flex items-center gap-1"><Icon icon={Mestolo} size="sm" /> {recipe.servingsBase} porzioni</span>
        {lastCooked && (
          <span className="inline-flex items-center gap-1" title={formatRelativeDate(lastCooked.toISOString())}>
            <Icon icon={CalendarDays} size="sm" /> Ultima volta {formatDate(lastCooked.toISOString())}
          </span>
        )}
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <CookButton recipeId={recipe.id} />
        <FavoriteButton recipeId={recipe.id} initialFavorite={recipe.favorites.length > 0} />
        <Link href={`/recipes/${recipe.id}/edit`} className={actionClasses} aria-label="Modifica">
          <Icon icon={Pencil} size="sm" /> <span className="hidden sm:inline">Modifica</span>
        </Link>
        <Link href={`/recipes/${recipe.id}/print`} className={actionClasses} aria-label="Stampa">
          <Icon icon={Printer} size="sm" /> <span className="hidden sm:inline">Stampa</span>
        </Link>
        <div className="ml-auto">
          <DeleteRecipeButton recipeId={recipe.id} title={recipe.title} />
        </div>
      </div>

      {recipe.description && <p className="mt-6 leading-7 text-muted-foreground">{recipe.description}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {recipe.tags.map((tag) => (
          <Badge key={tag.id} variant="accent">{tag.name}</Badge>
        ))}
      </div>

      <div className="data mt-5 flex flex-wrap gap-x-5 gap-y-2 text-muted-foreground">
        {stats.timesCooked > 0 && (
          <span className="inline-flex items-center gap-1">
            <Icon icon={Pentola} size="sm" /> Cucinata {stats.timesCooked} {stats.timesCooked === 1 ? "volta" : "volte"}
          </span>
        )}
        {stats.avgRating != null && (
          <span className="inline-flex items-center gap-1">
            <Icon icon={Star} size="sm" className="fill-current" /> {stats.avgRating.toFixed(1)}
          </span>
        )}
        {recipe.sourceUrl && (
          <a
            href={recipe.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-hour-mark underline-offset-2 hover:underline"
          >
            <Icon icon={ExternalLink} size="sm" /> Fonte
          </a>
        )}
        {recipe.videoUrl && (
          <a
            href={recipe.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-hour-mark underline-offset-2 hover:underline"
          >
            <Icon icon={Video} size="sm" /> Guarda il video
          </a>
        )}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        <span title={formatRelativeDate(recipe.createdAt.toISOString())}>Aggiunta il {formatDate(recipe.createdAt.toISOString())}</span>
        {recipe.updatedAt.getTime() - recipe.createdAt.getTime() > EDIT_THRESHOLD_MS && (
          <> · <span title={formatRelativeDate(recipe.updatedAt.toISOString())}>modificata il {formatDate(recipe.updatedAt.toISOString())}</span></>
        )}
        {" · "}
        {recipe.createdBy.name}
      </p>

      {recipe.equipment.length > 0 && (
          <section className="mt-8">
            <h2 className="section-title mb-3 flex items-center gap-2"><Icon icon={CookingPot} size="sm" /> Attrezzatura</h2>
            <div className="flex flex-wrap gap-2">
              {recipe.equipment.map((item) => (
                <Badge key={item}>{item}</Badge>
              ))}
            </div>
          </section>
      )}

        <section className="mt-10">
          <h2 className="section-title mb-3 flex items-center gap-2"><Icon icon={ShoppingBasket} size="sm" /> Ingredienti</h2>
          <ServingsAdjuster
            recipeId={recipe.id}
            baseServings={recipe.servingsBase}
            ingredients={recipe.ingredients}
          />
        </section>

        <section className="mt-10">
          <RecipeStepsView
            heading={<h2 className="section-title flex items-center gap-2"><Icon icon={ListOrdered} size="sm" /> Passaggi</h2>}
            recipeId={recipe.id}
            baseServings={recipe.servingsBase}
            ingredients={recipe.ingredients}
            listView={
              <ol className="divide-y divide-border border-y border-border">
                {recipe.steps.map((step) => (
                  <li key={step.id} className="flex gap-4 py-5 text-foreground first:pt-0">
                    <span className="font-display w-12 shrink-0 text-5xl leading-none text-hour-mark" aria-hidden="true">{step.sortOrder + 1}</span>
                    {step.imageFilename && (
                      <StepImageThumb filename={step.imageFilename} alt={`Passaggio ${step.sortOrder + 1}`} />
                    )}
                    <span className="min-w-0 flex-1 leading-7">
                      <span className="sr-only">Passaggio {step.sortOrder + 1}: </span>
                      {step.instruction}
                      {step.optional && (
                        <Badge variant="neutral" size="sm" className="ml-2">
                          facoltativo
                        </Badge>
                      )}
                      {step.timerMinutes != null && (
                        <span className="data ml-2 inline-flex items-center gap-1 text-muted-foreground">
                          <Icon icon={Timer} size="sm" /> {step.timerMinutes} min
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            }
          />
        </section>

      {recipe.nutrition && (
          <section className="mt-10">
            <h2 className="section-title mb-3 flex items-center gap-2"><Icon icon={Activity} size="sm" /> <span>Valori nutrizionali <span className="font-sans text-sm font-normal text-muted-foreground">per porzione</span></span></h2>
            <dl className="grid grid-cols-1 gap-x-6 text-sm sm:grid-cols-2">
              {NUTRITION_FIELDS.map(({ key, label, unit }) => {
                const value = recipe.nutrition![key];
                if (value == null) return null;
                return (
                  <div key={key} className="flex justify-between gap-2 border-b border-border py-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="data text-foreground">
                      {value}
                      {unit}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
      )}

        <CookLogSection
          recipeId={recipe.id}
          currentUserId={user.id}
          initialLogs={recipe.cookLogs.map((log) => ({
            id: log.id,
            userId: log.userId,
            cookedAt: log.cookedAt.toISOString(),
            rating: log.rating,
            notes: log.notes,
            photoFilename: log.photoFilename,
            user: { name: log.user.name },
          }))}
        />
    </div>
  );
}
