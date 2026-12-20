import { z } from "zod";
import { ResourceTemplate, type McpServer, type ServerContext } from "@modelcontextprotocol/server";
import { prisma } from "@/lib/db";
import { recipeInputSchema, uploadFilenameSchema, type RecipeInput } from "@/lib/recipeSchema";
import { orderedIngredientsAndSteps } from "@/lib/recipeInclude";
import { computeCookStats } from "@/lib/recipeStats";
import { buildRecipeWhere, rankByIngredients } from "@/lib/recipeSearch";
import { pickNext } from "@/lib/deckScore";
import { scaleQuantity } from "@/lib/scaling";
import { applyUnitPreference } from "@/lib/units";
import { checkImportRateLimit, isRateLimited, recordAttempt } from "@/lib/rateLimit";
import { UploadError, deleteUpload, fetchImageBuffer, saveUploadFromBuffer } from "@/lib/uploads";
import { recipeTable } from "@/lib/services/recipeTable";
import { translateRecipe } from "@/lib/ai/translateRecipe";
import { extractRecipe } from "@/lib/ai/extractRecipe";
import { resolveStepImages, type ExtractedRecipe, type StepWithImage } from "@/lib/ai/schema";
import { importFromVideo, VideoImportError } from "@/lib/videoImport";
import { AiTaskError } from "@/lib/ai/runAiTask";
import { detectVideoPlatform } from "@/lib/videoPlatforms";
import {
  createRecipe,
  deleteRecipe,
  importFromLink,
  ImportFetchError,
  mergeTags,
  searchRecipes,
  setFavorite,
  updateRecipe,
} from "@/lib/services/recipes";
import type { Scope } from "@/lib/oauth/tokens";
import { buildShoppingList } from "@/lib/mcp/shoppingList";

export const MCP_INSTRUCTIONS = `Fatto è il ricettario di famiglia (in italiano). Le ricette sono condivise: chiunque della famiglia può modificarle.
Quantità degli ingredienti riferite a servingsBase porzioni: usa get_recipe con servings per scalarle.
Per "cosa cucino con…" usa what_can_i_cook; per la spesa shopping_list.
Per importare da un link, un reel o un testo usa import_recipe, mostra la bozza all'utente e salvala con create_recipe.
Chiedi sempre conferma prima di delete_recipe o delete_cook_log.`;

const TOOL_RATE_LIMIT = 120;
const TOOL_RATE_WINDOW_MS = 60_000;

class ToolError extends Error {}

type Caller = { userId: string; scopes: string[]; token: string };

function caller(ctx: ServerContext): Caller {
  const auth = ctx.http?.authInfo;
  const userId = auth?.extra?.userId;
  if (!auth || typeof userId !== "string") throw new ToolError("Non autenticato");
  return { userId, scopes: auth.scopes, token: auth.token };
}

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 1) }] });

/** Scope, rate limit per token ed errori come risultato isError (leggibile dal modello) invece di eccezioni. */
function guarded<A>(scope: Scope, fn: (args: A, who: Caller, ctx: ServerContext) => Promise<unknown>) {
  return async (args: A, ctx: ServerContext) => {
    try {
      const who = caller(ctx);
      if (!who.scopes.includes(scope)) throw new ToolError(`Permesso mancante: ${scope}. Ricollega l'app con accesso in scrittura.`);
      const key = `mcp:${who.token.slice(-16)}`;
      if (isRateLimited(key, TOOL_RATE_LIMIT, TOOL_RATE_WINDOW_MS)) throw new ToolError("Troppe richieste, riprova tra un minuto.");
      recordAttempt(key, TOOL_RATE_WINDOW_MS);
      return text(await fn(args, who, ctx));
    } catch (err) {
      // solo gli errori pensati per l'utente escono col loro messaggio; il resto (DB, bug) resta nei log
      const userFacing = [ToolError, UploadError, ImportFetchError, VideoImportError, AiTaskError].some((E) => err instanceof E);
      if (!userFacing) console.error("[mcp] tool fallito", err);
      const message = userFacing ? (err as Error).message : "Errore interno";
      return { ...text({ error: message }), isError: true };
    }
  };
}

const READ = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };

const recipeSummary = (r: {
  id: string;
  title: string;
  servingsBase: number;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  tags: { name: string }[];
  favorite?: boolean;
  cookCount?: number;
  avgRating?: number | null;
}) => ({
  id: r.id,
  title: r.title,
  servings: r.servingsBase,
  prepMinutes: r.prepTimeMinutes,
  cookMinutes: r.cookTimeMinutes,
  tags: r.tags.map((t) => t.name),
  favorite: r.favorite,
  cookCount: r.cookCount,
  avgRating: r.avgRating,
});

async function tagIdsByName(names: string[] | undefined) {
  if (!names?.length) return [];
  const tags = await prisma.tag.findMany({ where: { name: { in: names, mode: "insensitive" } }, select: { id: true } });
  if (tags.length === 0) throw new ToolError(`Nessun tag trovato tra: ${names.join(", ")}. Usa list_tags.`);
  return tags.map((t) => t.id);
}

const fullRecipeInclude = {
  ...orderedIngredientsAndSteps,
  tags: true,
  nutrition: true,
  images: { orderBy: { sortOrder: "asc" as const } },
};

async function loadRecipe(id: string) {
  const recipe = await prisma.recipe.findUnique({ where: { id }, include: fullRecipeInclude });
  if (!recipe) throw new ToolError("Ricetta non trovata");
  return recipe;
}

type FullRecipe = Awaited<ReturnType<typeof loadRecipe>>;

const NUTRITION_KEYS = ["caloriesKcal", "proteinG", "carbsG", "fatG", "fiberG", "sugarG", "saturatedFatG", "sodiumMg"] as const;

function toRecipeInput(r: FullRecipe): RecipeInput {
  return {
    title: r.title,
    description: r.description,
    servingsBase: r.servingsBase,
    prepTimeMinutes: r.prepTimeMinutes,
    cookTimeMinutes: r.cookTimeMinutes,
    sourceUrl: r.sourceUrl,
    videoUrl: r.videoUrl,
    equipment: r.equipment,
    nutrition: Object.fromEntries(NUTRITION_KEYS.map((k) => [k, r.nutrition?.[k] ?? null])) as RecipeInput["nutrition"],
    ingredients: r.ingredients.map(({ name, quantity, unit, optional }) => ({ name, quantity, unit, optional })),
    steps: r.steps.map(({ instruction, timerMinutes, optional, imageFilename }) => ({ instruction, timerMinutes, optional, imageFilename })),
    tags: r.tags.map((t) => t.name),
  };
}

const positiveOrNull = (n: number | null | undefined) => (n != null && n > 0 ? Math.round(n) : null);

/** Bozza AI (stesso formato dell'import nell'app) nel formato di create_recipe. */
function draftToCreateInput(d: Omit<ExtractedRecipe, "steps"> & { steps: StepWithImage[] }, source: { url?: string; isVideo?: boolean }, photoFilename: string | null, galleryFilenames: string[]) {
  const n = d.nutrition;
  return {
    recipe: {
      title: d.title,
      description: d.description,
      servingsBase: positiveOrNull(d.servings) ?? 4,
      prepTimeMinutes: positiveOrNull(d.prep_time_minutes),
      cookTimeMinutes: positiveOrNull(d.cook_time_minutes),
      sourceUrl: source.url ?? null,
      videoUrl: source.isVideo ? (source.url ?? null) : null,
      equipment: d.equipment,
      nutrition: {
        caloriesKcal: n?.calories ?? null,
        proteinG: n?.protein_g ?? null,
        carbsG: n?.carbs_g ?? null,
        fatG: n?.fat_g ?? null,
        fiberG: n?.fiber_g ?? null,
        sugarG: n?.sugar_g ?? null,
        saturatedFatG: n?.saturated_fat_g ?? null,
        sodiumMg: n?.sodium_mg ?? null,
      },
      ingredients: d.ingredients.map((i) => ({ name: i.name, quantity: i.quantity && i.quantity > 0 ? i.quantity : null, unit: i.unit, optional: i.optional })),
      steps: d.steps.map((s) => ({ instruction: s.instruction, timerMinutes: positiveOrNull(s.timer_minutes), optional: s.optional, imageFilename: s.image_filename ?? null })),
      tags: d.tags,
    } satisfies RecipeInput,
    photoFilename,
    galleryFilenames: [...new Set([photoFilename, ...galleryFilenames].filter((f): f is string => !!f))],
  };
}

const photoFields = {
  photoFilename: uploadFilenameSchema.nullable().optional().describe("Copertina: nome file già caricato (es. da import_recipe)"),
  galleryFilenames: z.array(uploadFilenameSchema).max(50).optional().describe("Galleria: nomi file già caricati, in ordine"),
};

const createInputSchema = z.object({ recipe: recipeInputSchema, ...photoFields });

async function saveNewRecipe(userId: string, input: z.infer<typeof createInputSchema>) {
  const recipe = await createRecipe(userId, {
    data: input.recipe,
    photo: null,
    existingPhotoUrl: input.photoFilename ?? null,
    galleryPhotos: [],
    galleryExisting: input.galleryFilenames ?? [],
    stepImages: input.recipe.steps.map(() => null),
  });
  return { id: recipe.id, title: recipe.title, saved: true };
}

export function registerFattoTools(server: McpServer) {
  // ---- lettura ----
  server.registerTool(
    "search_recipes",
    {
      title: "Cerca ricette",
      description: "Cerca nel ricettario per testo, tag, ingredienti, tempi, voto, preferiti. Senza filtri elenca tutte le ricette.",
      inputSchema: z.object({
        query: z.string().max(200).optional().describe("Testo libero (titolo, descrizione, ingredienti)"),
        tags: z.array(z.string()).max(20).optional().describe("Nomi dei tag (vedi list_tags)"),
        tagMode: z.enum(["all", "any"]).optional(),
        ingredients: z.array(z.string()).max(20).optional(),
        maxPrepMinutes: z.number().int().positive().optional(),
        maxCookMinutes: z.number().int().positive().optional(),
        minRating: z.number().min(1).max(5).optional(),
        favoritesOnly: z.boolean().optional(),
        sort: z.enum(["relevance", "best-match", "recent", "most-cooked", "top-rated", "stale", "prep-time", "alpha"]).optional(),
        limit: z.number().int().min(1).max(100).default(25),
      }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: {
      query?: string; tags?: string[]; tagMode?: "all" | "any"; ingredients?: string[]; maxPrepMinutes?: number; maxCookMinutes?: number;
      minRating?: number; favoritesOnly?: boolean; sort?: string; limit: number;
    }, who) => {
      const p = new URLSearchParams();
      if (a.query) p.set("q", a.query);
      const tagIds = await tagIdsByName(a.tags);
      if (tagIds.length) p.set("tags", tagIds.join(","));
      if (a.tagMode) p.set("tagMode", a.tagMode);
      if (a.ingredients?.length) p.set("ingredients", a.ingredients.join(","));
      if (a.maxPrepMinutes) p.set("prepMax", String(a.maxPrepMinutes));
      if (a.maxCookMinutes) p.set("cookMax", String(a.maxCookMinutes));
      if (a.minRating) p.set("ratingMin", String(a.minRating));
      if (a.favoritesOnly) p.set("favorites", "1");
      p.set("sort", a.sort ?? (a.query ? "relevance" : a.ingredients?.length ? "best-match" : "recent"));
      const rows = await searchRecipes(who.userId, p);
      return { total: rows.length, recipes: rows.slice(0, a.limit).map(recipeSummary) };
    }),
  );

  server.registerTool(
    "what_can_i_cook",
    {
      title: "Cosa cucino con…",
      description: "Ricette che usano gli ingredienti indicati, le più corrispondenti per prime.",
      inputSchema: z.object({ ingredients: z.array(z.string().min(1)).min(1).max(20), limit: z.number().int().min(1).max(50).default(10) }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { ingredients: string[]; limit: number }, who) => {
      const p = new URLSearchParams({ ingredients: a.ingredients.join(","), sort: "best-match" });
      const rows = await searchRecipes(who.userId, p);
      return { total: rows.length, recipes: rows.slice(0, a.limit).map(recipeSummary) };
    }),
  );

  server.registerTool(
    "get_recipe",
    {
      title: "Leggi ricetta",
      description: "Ricetta completa: ingredienti (scalati a servings se indicato, in grammi/ml con metric), passaggi, tag, valori nutrizionali, storico cotture.",
      inputSchema: z.object({
        id: z.string().min(1),
        servings: z.number().int().positive().max(100).optional(),
        metric: z.boolean().optional().describe("Converti tazze/cucchiai in g/ml"),
      }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { id: string; servings?: number; metric?: boolean }, who) => {
      const r = await loadRecipe(a.id);
      const [logs, fav] = await Promise.all([
        prisma.cookLog.findMany({ where: { recipeId: r.id }, orderBy: { cookedAt: "desc" }, include: { user: { select: { name: true } } } }),
        prisma.favorite.findUnique({ where: { userId_recipeId: { userId: who.userId, recipeId: r.id } } }),
      ]);
      const servings = a.servings ?? r.servingsBase;
      const input = toRecipeInput(r);
      return {
        id: r.id,
        ...input,
        servings,
        ingredients: input.ingredients.map((ing) => {
          const q = scaleQuantity(ing.quantity, r.servingsBase, servings);
          return q == null ? ing : { ...ing, ...applyUnitPreference(Math.round(q * 100) / 100, ing.unit, !!a.metric, ing.name) };
        }),
        photoFilename: r.photoUrl,
        galleryFilenames: r.images.map((i) => i.filename),
        favorite: !!fav,
        ...computeCookStats(logs),
        cookLogs: logs.slice(0, 10).map((l) => ({ id: l.id, by: l.user.name, cookedAt: l.cookedAt, rating: l.rating, notes: l.notes })),
        createdAt: r.createdAt,
      };
    }),
  );

  server.registerTool(
    "suggest_tonight",
    {
      title: "Proposta per stasera",
      description: "Propone ricette a caso per stasera (come la pagina Decidi), escludendo quelle scartate nelle ultime 24 ore.",
      inputSchema: z.object({
        count: z.number().int().min(1).max(10).default(3),
        tags: z.array(z.string()).max(10).optional(),
        ingredients: z.array(z.string()).max(10).optional(),
        maxPrepMinutes: z.number().int().positive().optional(),
        maxCookMinutes: z.number().int().positive().optional(),
      }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { count: number; tags?: string[]; ingredients?: string[]; maxPrepMinutes?: number; maxCookMinutes?: number }, who) => {
      const ranked = await rankByIngredients(a.ingredients ?? []);
      if (ranked?.size === 0) return { recipes: [] };
      const pool = await prisma.recipe.findMany({
        where: {
          ...buildRecipeWhere({
            tagIds: await tagIdsByName(a.tags),
            tagMode: "any",
            prepMax: a.maxPrepMinutes ?? null,
            cookMax: a.maxCookMinutes ?? null,
            idConstraints: ranked ? [[...ranked.keys()]] : [],
          }),
          swipeRejects: { none: { userId: who.userId, rejectedAt: { gt: new Date(Date.now() - 24 * 60 * 60_000) } } },
        },
        include: { tags: true },
      });
      const picks = [];
      const empty = new Map();
      while (picks.length < a.count && pool.length > 0) {
        const next = pickNext(pool, empty, empty)!;
        pool.splice(pool.indexOf(next), 1);
        picks.push(recipeSummary(next));
      }
      return { recipes: picks };
    }),
  );

  server.registerTool(
    "shopping_list",
    {
      title: "Lista della spesa",
      description: "Lista della spesa unica per più ricette, con quantità scalate alle porzioni e sommate.",
      inputSchema: z.object({
        recipes: z.array(z.object({ id: z.string().min(1), servings: z.number().int().positive().max(100).optional() })).min(1).max(30),
        metric: z.boolean().optional(),
        includeOptional: z.boolean().default(true),
      }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { recipes: { id: string; servings?: number }[]; metric?: boolean; includeOptional: boolean }) => {
      const rows = await prisma.recipe.findMany({ where: { id: { in: a.recipes.map((r) => r.id) } }, include: { ingredients: { orderBy: { sortOrder: "asc" } } } });
      const missing = a.recipes.filter((r) => !rows.some((row) => row.id === r.id)).map((r) => r.id);
      if (missing.length) throw new ToolError(`Ricette non trovate: ${missing.join(", ")}`);
      const items = buildShoppingList(
        a.recipes.map((req) => {
          const r = rows.find((row) => row.id === req.id)!;
          return { title: r.title, servingsBase: r.servingsBase, servings: req.servings ?? r.servingsBase, ingredients: r.ingredients.filter((i) => a.includeOptional || !i.optional) };
        }),
        !!a.metric,
      );
      return { items };
    }),
  );

  server.registerTool(
    "list_tags",
    { title: "Elenca tag", description: "Tutti i tag con il numero di ricette.", inputSchema: z.object({}), annotations: READ },
    guarded("fatto:read", async () => {
      const tags = await prisma.tag.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { recipes: true } } } });
      return tags.map((t) => ({ id: t.id, name: t.name, recipes: t._count.recipes }));
    }),
  );

  server.registerTool(
    "list_ingredients",
    { title: "Elenca ingredienti", description: "Nomi distinti degli ingredienti usati nelle ricette.", inputSchema: z.object({}), annotations: READ },
    guarded("fatto:read", async () => {
      const rows = await prisma.$queryRaw<{ name: string }[]>`SELECT DISTINCT lower(trim(name)) AS name FROM "Ingredient" ORDER BY 1`;
      return rows.map((r) => r.name);
    }),
  );

  server.registerTool(
    "get_cook_history",
    {
      title: "Storico cotture",
      description: "Cotture registrate (voto, note), le più recenti prima. Di una ricetta, o di tutte.",
      inputSchema: z.object({ recipeId: z.string().optional(), limit: z.number().int().min(1).max(100).default(20) }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { recipeId?: string; limit: number }) => {
      const logs = await prisma.cookLog.findMany({
        where: a.recipeId ? { recipeId: a.recipeId } : {},
        orderBy: { cookedAt: "desc" },
        take: a.limit,
        include: { user: { select: { name: true } }, recipe: { select: { title: true } } },
      });
      return logs.map((l) => ({ id: l.id, recipeId: l.recipeId, recipe: l.recipe.title, by: l.user.name, cookedAt: l.cookedAt, rating: l.rating, notes: l.notes }));
    }),
  );

  // ---- scrittura ----
  server.registerTool(
    "create_recipe",
    {
      title: "Crea ricetta",
      description: "Salva una nuova ricetta. Quantità per servingsBase porzioni; null dove un valore manca.",
      inputSchema: createInputSchema,
      annotations: WRITE,
    },
    guarded("fatto:write", async (a: z.infer<typeof createInputSchema>, who) => saveNewRecipe(who.userId, a)),
  );

  const updateSchema = z.object({
    id: z.string().min(1),
    changes: recipeInputSchema.partial().describe("Solo i campi da cambiare; liste (ingredients, steps, tags, equipment) sostituite per intero"),
    ...photoFields,
  });
  server.registerTool(
    "update_recipe",
    {
      title: "Modifica ricetta",
      description: "Modifica una ricetta esistente. Leggila prima con get_recipe (senza servings) e passa le liste complete.",
      inputSchema: updateSchema,
      annotations: { ...WRITE, idempotentHint: true },
    },
    guarded("fatto:write", async (a: z.infer<typeof updateSchema>) => {
      const existing = await loadRecipe(a.id);
      const parsed = recipeInputSchema.safeParse({ ...toRecipeInput(existing), ...a.changes });
      if (!parsed.success) throw new ToolError(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
      const recipe = await updateRecipe(existing, {
        data: parsed.data,
        photo: null,
        existingPhotoUrl: a.photoFilename === undefined ? existing.photoUrl : a.photoFilename,
        galleryPhotos: [],
        galleryExisting: a.galleryFilenames ?? existing.images.map((i) => i.filename),
        stepImages: parsed.data.steps.map(() => null),
      });
      return { id: recipe.id, title: recipe.title, updated: true };
    }),
  );

  server.registerTool(
    "delete_recipe",
    {
      title: "Elimina ricetta",
      description: "Elimina definitivamente una ricetta, le sue foto e le cotture. Chiedi conferma all'utente prima.",
      inputSchema: z.object({ id: z.string().min(1) }),
      annotations: DESTRUCTIVE,
    },
    guarded("fatto:write", async (a: { id: string }) => {
      if (!(await deleteRecipe(a.id))) throw new ToolError("Ricetta non trovata");
      return { deleted: true };
    }),
  );

  server.registerTool(
    "set_favorite",
    {
      title: "Preferito",
      description: "Aggiunge o toglie una ricetta dai preferiti dell'utente.",
      inputSchema: z.object({ recipeId: z.string().min(1), favorite: z.boolean() }),
      annotations: { ...WRITE, idempotentHint: true },
    },
    guarded("fatto:write", async (a: { recipeId: string; favorite: boolean }, who) => {
      await loadRecipe(a.recipeId);
      await setFavorite(who.userId, a.recipeId, a.favorite);
      return { recipeId: a.recipeId, favorite: a.favorite };
    }),
  );

  server.registerTool(
    "log_cook",
    {
      title: "Registra cottura",
      description: "Segna che l'utente ha cucinato la ricetta, con voto e note facoltativi.",
      inputSchema: z.object({
        recipeId: z.string().min(1),
        rating: z.number().int().min(1).max(5).optional(),
        notes: z.string().max(2000).optional(),
        cookedAt: z.iso.datetime({ offset: true }).optional().describe("Default: adesso"),
      }),
      annotations: WRITE,
    },
    guarded("fatto:write", async (a: { recipeId: string; rating?: number; notes?: string; cookedAt?: string }, who) => {
      await loadRecipe(a.recipeId);
      const log = await prisma.cookLog.create({
        data: { recipeId: a.recipeId, userId: who.userId, rating: a.rating, notes: a.notes, ...(a.cookedAt && { cookedAt: new Date(a.cookedAt) }) },
      });
      return { id: log.id, cookedAt: log.cookedAt };
    }),
  );

  server.registerTool(
    "update_cook_log",
    {
      title: "Modifica cottura",
      description: "Cambia voto o note di una propria cottura (null per cancellarli).",
      inputSchema: z.object({ id: z.string().min(1), rating: z.number().int().min(1).max(5).nullable().optional(), notes: z.string().max(2000).nullable().optional() }),
      annotations: { ...WRITE, idempotentHint: true },
    },
    guarded("fatto:write", async (a: { id: string; rating?: number | null; notes?: string | null }, who) => {
      const { count } = await prisma.cookLog.updateMany({ where: { id: a.id, userId: who.userId }, data: { rating: a.rating, notes: a.notes } });
      if (count === 0) throw new ToolError("Cottura non trovata");
      return { id: a.id, updated: true };
    }),
  );

  server.registerTool(
    "delete_cook_log",
    {
      title: "Elimina cottura",
      description: "Elimina una propria cottura registrata. Chiedi conferma prima.",
      inputSchema: z.object({ id: z.string().min(1) }),
      annotations: DESTRUCTIVE,
    },
    guarded("fatto:write", async (a: { id: string }, who) => {
      const log = await prisma.cookLog.findUnique({ where: { id: a.id, userId: who.userId } });
      if (!log) throw new ToolError("Cottura non trovata");
      await prisma.cookLog.delete({ where: { id: a.id } });
      await deleteUpload(log.photoFilename);
      return { deleted: true };
    }),
  );

  server.registerTool(
    "skip_tonight",
    {
      title: "Scarta per stasera",
      description: "Esclude una ricetta dalle proposte per 24 ore (come scorrere a sinistra in Decidi). reset=true riporta tutte le scartate.",
      inputSchema: z.object({ recipeId: z.string().optional(), reset: z.boolean().optional() }),
      annotations: WRITE,
    },
    guarded("fatto:write", async (a: { recipeId?: string; reset?: boolean }, who) => {
      if (a.reset) {
        await prisma.swipeReject.deleteMany({ where: { userId: who.userId } });
        return { reset: true };
      }
      if (!a.recipeId) throw new ToolError("Serve recipeId oppure reset=true");
      await loadRecipe(a.recipeId);
      await prisma.swipeReject.upsert({
        where: { userId_recipeId: { userId: who.userId, recipeId: a.recipeId } },
        create: { userId: who.userId, recipeId: a.recipeId },
        update: { rejectedAt: new Date() },
      });
      return { skipped: a.recipeId };
    }),
  );

  server.registerTool(
    "import_recipe",
    {
      title: "Importa ricetta",
      description:
        "Estrae una ricetta con l'AI da un link (pagina web, reel Instagram, YouTube, TikTok) o da un testo. Torna una bozza nel formato di create_recipe; con save=true la salva subito. Può richiedere qualche minuto per i video.",
      inputSchema: z.object({
        url: z.url().max(2000).optional(),
        text: z.string().min(1).max(20000).optional(),
        notes: z.string().max(5000).optional().describe("Solo video: note aggiuntive (es. ricetta nella didascalia)"),
        save: z.boolean().default(false),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    guarded("fatto:write", async (a: { url?: string; text?: string; notes?: string; save: boolean }, who, ctx) => {
      if (!a.url === !a.text) throw new ToolError("Passa url oppure text (uno dei due)");
      if (checkImportRateLimit(who.userId)) throw new ToolError("Troppe importazioni, riprova tra qualche minuto.");
      const signal = ctx.http?.req?.signal ?? AbortSignal.timeout(10 * 60_000);
      let draft;
      if (a.text) {
        const { recipe } = await extractRecipe(a.text);
        draft = draftToCreateInput({ ...recipe, steps: resolveStepImages(recipe.steps, []) }, {}, null, []);
      } else {
        const url = a.url!;
        if (!/^https?:\/\//i.test(url)) throw new ToolError("Link non valido");
        const existing = await prisma.recipe.findFirst({ where: { OR: [{ sourceUrl: url }, { videoUrl: url }] }, select: { id: true, title: true } });
        if (existing) return { alreadySaved: existing };
        const platform = detectVideoPlatform(url);
        if (platform) {
          const { recipe, galleryFilenames, photoUrl } = await importFromVideo(url, a.notes, platform, () => {}, signal);
          draft = draftToCreateInput(recipe, { url, isVideo: true }, photoUrl, galleryFilenames);
        } else {
          const recipe = await importFromLink(url, () => {}, signal);
          draft = draftToCreateInput(recipe, { url }, recipe.photoUrl, []);
        }
      }
      if (!a.save) return { draft };
      const parsed = createInputSchema.safeParse(draft);
      if (!parsed.success) return { draft, saved: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
      return saveNewRecipe(who.userId, parsed.data);
    }),
  );

  server.registerTool(
    "merge_tags",
    {
      title: "Unisci tag",
      description: "Solo admin: sposta le ricette di mergeId su keepId ed elimina mergeId.",
      inputSchema: z.object({ keepId: z.string().min(1), mergeId: z.string().min(1) }),
      annotations: DESTRUCTIVE,
    },
    guarded("fatto:write", async (a: { keepId: string; mergeId: string }, who) => {
      await requireAdmin(who.userId);
      if (a.keepId === a.mergeId) throw new ToolError("Due tag diversi, per favore");
      if (!(await mergeTags(a.keepId, a.mergeId))) throw new ToolError("Tag non trovato");
      return { merged: true };
    }),
  );
  server.registerTool(
    "get_recipe_table",
    {
      title: "Tabella ricetta",
      description: "La ricetta come tabella (ingredienti a sinistra, passaggi che li uniscono a destra), stile Cooking for Engineers.",
      inputSchema: z.object({ id: z.string().min(1) }),
      annotations: READ,
    },
    guarded("fatto:read", async (a: { id: string }, who) => {
      const result = await recipeTable(who.userId, a.id);
      if (!result) throw new ToolError("Ricetta non trovata");
      return result;
    }),
  );

  server.registerTool(
    "find_duplicate_tags",
    {
      title: "Tag doppioni",
      description: "Solo admin: coppie di tag con nomi simili, da unire con merge_tags.",
      inputSchema: z.object({}),
      annotations: READ,
    },
    guarded("fatto:read", async (_a: Record<string, never>, who) => {
      await requireAdmin(who.userId);
      const pairs = await prisma.$queryRaw<{ aId: string; aName: string; bId: string; bName: string; sim: number }[]>`
        SELECT a.id AS "aId", a.name AS "aName", b.id AS "bId", b.name AS "bName", similarity(a.name, b.name) AS sim
        FROM "Tag" a JOIN "Tag" b ON a.id < b.id
        WHERE similarity(a.name, b.name) > 0.35 OR lower(a.name) = lower(b.name)
        ORDER BY sim DESC
      `;
      return { pairs };
    }),
  );

  server.registerTool(
    "translate_recipe",
    {
      title: "Traduci ricetta",
      description: "Traduce titolo, descrizione, ingredienti, passaggi, attrezzatura e tag. Non salva: per salvare usa update_recipe con i testi tradotti.",
      inputSchema: z.object({ id: z.string().min(1), targetLanguage: z.enum(["italiano", "inglese", "spagnolo", "francese", "tedesco"]) }),
      annotations: { ...READ, openWorldHint: true },
    },
    guarded("fatto:read", async (a: { id: string; targetLanguage: string }, who) => {
      const r = await loadRecipe(a.id);
      if (checkImportRateLimit(who.userId)) throw new ToolError("Troppe richieste AI, riprova tra qualche minuto.");
      const { result } = await translateRecipe(
        {
          title: r.title,
          description: r.description,
          ingredientNames: r.ingredients.map((i) => i.name),
          stepInstructions: r.steps.map((s) => s.instruction),
          equipment: r.equipment,
          tags: r.tags.map((t) => t.name),
        },
        a.targetLanguage,
      );
      return { id: r.id, targetLanguage: a.targetLanguage, ...result };
    }),
  );

  server.registerTool(
    "set_recipe_photo",
    {
      title: "Foto ricetta",
      description: "Scarica un'immagine da un URL pubblico e la mette come copertina (o in galleria con asCover=false).",
      inputSchema: z.object({ id: z.string().min(1), imageUrl: z.string().url(), asCover: z.boolean().default(true) }),
      annotations: { ...WRITE, openWorldHint: true },
    },
    guarded("fatto:write", async (a: { id: string; imageUrl: string; asCover: boolean }) => {
      const existing = await loadRecipe(a.id);
      const img = await fetchImageBuffer(a.imageUrl);
      if (!img) throw new ToolError("Immagine non scaricabile: serve un URL pubblico che restituisca un'immagine (max 10MB).");
      const file = new File([new Uint8Array(img.buffer)], "foto.jpg", { type: img.contentType });
      const data = toRecipeInput(existing);
      const recipe = await updateRecipe(existing, {
        data,
        photo: a.asCover ? file : null,
        existingPhotoUrl: existing.photoUrl,
        galleryPhotos: a.asCover ? [] : [file],
        galleryExisting: existing.images.map((i) => i.filename),
        stepImages: data.steps.map(() => null),
      });
      return { id: recipe.id, photoFilename: recipe.photoUrl, updated: true };
    }),
  );

  server.registerTool(
    "set_cook_log_photo",
    {
      title: "Foto cottura",
      description: "Mette (da URL pubblico) o toglie (imageUrl null) la foto di una propria cottura.",
      inputSchema: z.object({ cookLogId: z.string().min(1), imageUrl: z.string().url().nullable() }),
      annotations: { ...WRITE, openWorldHint: true },
    },
    guarded("fatto:write", async (a: { cookLogId: string; imageUrl: string | null }, who) => {
      const log = await prisma.cookLog.findUnique({ where: { id: a.cookLogId, userId: who.userId } });
      if (!log) throw new ToolError("Cottura non trovata (puoi cambiare solo le tue)");
      let filename: string | null = null;
      if (a.imageUrl) {
        const img = await fetchImageBuffer(a.imageUrl);
        if (!img) throw new ToolError("Immagine non scaricabile: serve un URL pubblico che restituisca un'immagine (max 10MB).");
        filename = await saveUploadFromBuffer(img.buffer, img.contentType);
      }
      await prisma.cookLog.update({ where: { id: log.id }, data: { photoFilename: filename } });
      await deleteUpload(log.photoFilename);
      return { cookLogId: log.id, photoFilename: filename };
    }),
  );

  // ---- risorse ----
  server.registerResource(
    "recipe",
    new ResourceTemplate("fatto://recipe/{id}", {
      list: async (ctx) => {
        requireRead(ctx);
        const rows = await prisma.recipe.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } });
        return { resources: rows.map((r) => ({ uri: `fatto://recipe/${r.id}`, name: r.title, mimeType: "text/markdown" })) };
      },
    }),
    { title: "Ricetta", description: "Una ricetta del ricettario in markdown", mimeType: "text/markdown" },
    async (uri, vars, ctx) => {
      requireRead(ctx);
      const r = await loadRecipe(String(vars.id));
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: recipeMarkdown(r) }] };
    },
  );

  // ---- prompt ----
  server.registerPrompt(
    "menu_settimana",
    {
      title: "Menu della settimana",
      description: "Propone un menu di cene dal ricettario, con lista della spesa.",
      argsSchema: z.object({
        giorni: z.string().optional().describe("Quante cene (default 5)"),
        persone: z.string().optional().describe("Per quante persone (default porzioni della ricetta)"),
        note: z.string().optional().describe("Preferenze: veloce, vegetariano, ingredienti da finire…"),
      }),
    },
    (a: { giorni?: string; persone?: string; note?: string }) => userPrompt(
      `Prepara un menu di ${a.giorni || "5"} cene usando solo ricette del mio ricettario Fatto` +
        `${a.persone ? `, per ${a.persone} persone` : ""}. ${a.note ? `Preferenze: ${a.note}. ` : ""}` +
        "Usa suggest_tonight e search_recipes, varia i tipi di piatto ed evita ricette cucinate di recente (get_cook_history). " +
        "Poi crea la lista della spesa con shopping_list per le ricette scelte.",
    ),
  );

  server.registerPrompt(
    "lista_spesa",
    {
      title: "Lista della spesa",
      description: "Lista della spesa unita per alcune ricette.",
      argsSchema: z.object({
        ricette: z.string().describe("Nomi delle ricette, separati da virgola"),
        persone: z.string().optional(),
      }),
    },
    (a: { ricette: string; persone?: string }) => userPrompt(
      `Trova nel ricettario Fatto queste ricette: ${a.ricette}. ` +
        `Poi fai la lista della spesa con shopping_list${a.persone ? ` per ${a.persone} persone ciascuna` : ""}, ` +
        "raggruppata per reparto del supermercato, in grammi/ml.",
    ),
  );
}

const userPrompt = (text: string) => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text } }] });

function requireRead(ctx: ServerContext) {
  if (!caller(ctx).scopes.includes("fatto:read")) throw new ToolError("Permesso mancante: fatto:read");
}

async function requireAdmin(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  if (!user?.isAdmin) throw new ToolError("Solo un admin può farlo");
}

function recipeMarkdown(r: FullRecipe) {
  const q = (i: FullRecipe["ingredients"][number]) => [i.quantity, i.unit].filter((x) => x != null && x !== "").join(" ");
  const times = [r.prepTimeMinutes && `preparazione ${r.prepTimeMinutes} min`, r.cookTimeMinutes && `cottura ${r.cookTimeMinutes} min`].filter(Boolean).join(", ");
  return [
    `# ${r.title}`,
    r.description ?? "",
    `Porzioni: ${r.servingsBase}${times ? ` · ${times}` : ""}`,
    r.tags.length ? `Tag: ${r.tags.map((t) => t.name).join(", ")}` : "",
    "## Ingredienti",
    ...r.ingredients.map((i) => `- ${q(i) ? `${q(i)} ` : ""}${i.name}${i.optional ? " (facoltativo)" : ""}`),
    "## Procedimento",
    ...r.steps.map((s, n) => `${n + 1}. ${s.instruction}${s.timerMinutes ? ` (${s.timerMinutes} min)` : ""}`),
    r.equipment.length ? `## Attrezzatura\n${r.equipment.map((e) => `- ${e}`).join("\n")}` : "",
    r.sourceUrl ? `Fonte: ${r.sourceUrl}` : "",
  ].filter(Boolean).join("\n\n");
}
