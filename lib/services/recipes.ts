import { prisma } from "@/lib/db";
import { deleteUpload, fetchImageBuffer, saveUploadFromBuffer } from "@/lib/uploads";
import { buildRecipeWhere, parseRecipeFilters, rankByIngredients, searchRecipesByText } from "@/lib/recipeSearch";
import { compareBySort, computeCookStats, parseRecipeSort, type RecipeSort } from "@/lib/recipeStats";
import {
  uploadRecipeImages,
  resolveRecipeWriteFields,
  recipeFilenames,
  deleteOrphanTags,
  deleteUnreferencedUploads,
} from "@/lib/recipeUpsert";
import { htmlToText } from "@/lib/ai/htmlToText";
import { extractRecipe } from "@/lib/ai/extractRecipe";
import { extractJsonLdRecipe } from "@/lib/ai/jsonLd";
import { resolveStepImages } from "@/lib/ai/schema";
import { MAX_VISION_IMAGES, type VisionImage } from "@/lib/ai/visionImage";
import { fetchPublic } from "@/lib/urlSafety";
import type { RecipeInput } from "@/lib/recipeSchema";
import type { Prisma } from "@/lib/generated/prisma/client";

// Logica condivisa tra le API REST dell'app e il server MCP (lib/mcp): stessa validazione, stessi effetti.

// relevance/best-match dipendono dalla query di Cerca; gli altri sono condivisi con la Home
type Sort = "relevance" | "best-match" | RecipeSort;

/** Ricerca di Cerca: q, filtri (vedi parseRecipeFilters) e sort, letti da searchParams. */
export async function searchRecipes(userId: string, searchParams: URLSearchParams) {
  const q = searchParams.get("q")?.trim();
  const { tagIds, tagMode, ingredientTerms, prepMax, cookMax, servingsMin, ratingMin, favoritesOnly } =
    parseRecipeFilters(searchParams);
  const sortParam = searchParams.get("sort");
  const sort: Sort = sortParam === "relevance" || sortParam === "best-match" ? sortParam : parseRecipeSort(sortParam);

  const ingredientRankByRecipeId = await rankByIngredients(ingredientTerms);
  if (ingredientRankByRecipeId?.size === 0) return [];

  let textRankByRecipeId: Map<string, number> | null = null;
  if (q) {
    const ranked = await searchRecipesByText(q);
    if (ranked.length === 0) return [];
    textRankByRecipeId = new Map(ranked.map((r) => [r.recipeId, r.rank]));
  }

  let ratingRecipeIds: string[] | null = null;
  if (ratingMin != null) {
    const ratingRows = await prisma.cookLog.groupBy({
      by: ["recipeId"],
      _avg: { rating: true },
      having: { rating: { _avg: { gte: ratingMin } } },
    });
    if (ratingRows.length === 0) return [];
    ratingRecipeIds = ratingRows.map((r) => r.recipeId);
  }

  const idConstraints = [textRankByRecipeId && [...textRankByRecipeId.keys()], ingredientRankByRecipeId && [...ingredientRankByRecipeId.keys()], ratingRecipeIds].filter(
    (c): c is string[] => c != null,
  );

  const where: Prisma.RecipeWhereInput = {
    ...buildRecipeWhere({ tagIds, tagMode, prepMax, cookMax, idConstraints }),
    ...(servingsMin != null && { servingsBase: { gte: servingsMin } }),
    ...(favoritesOnly && { favorites: { some: { userId } } }),
  };

  const rows = await prisma.recipe.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      tags: true,
      cookLogs: { select: { rating: true, cookedAt: true } },
      favorites: { where: { userId }, select: { id: true } },
    },
  });
  const recipes = rows.map(({ favorites, cookLogs, ...r }) => ({
    ...r,
    favorite: favorites.length > 0,
    ...computeCookStats(cookLogs),
  }));

  // relevance/best-match ricadono su "recent" quando il rank richiesto non c'è (es. relevance senza testo)
  if (sort === "best-match") {
    if (ingredientRankByRecipeId) recipes.sort((a, b) => ingredientRankByRecipeId.get(b.id)! - ingredientRankByRecipeId.get(a.id)!);
  } else if (sort === "relevance") {
    if (textRankByRecipeId) recipes.sort((a, b) => textRankByRecipeId.get(b.id)! - textRankByRecipeId.get(a.id)!);
  } else if (sort !== "recent") {
    recipes.sort((a, b) => compareBySort(sort, a, b));
  }
  return recipes;
}

/** Dati di scrittura di una ricetta: il form dell'app (con file) o un client MCP (solo nomi file già caricati). */
export type RecipeWrite = {
  data: RecipeInput;
  photo: File | null;
  existingPhotoUrl: string | null;
  galleryPhotos: File[];
  galleryExisting: string[];
  stepImages: (File | null)[];
};

/** Crea la ricetta. Lancia UploadError se un file non è valido. */
export async function createRecipe(userId: string, write: RecipeWrite) {
  const { data, photo, existingPhotoUrl, galleryPhotos, galleryExisting, stepImages } = write;
  const { photoUrl, galleryFilenames, stepImageFilenames, saved } = await uploadRecipeImages(
    photo,
    existingPhotoUrl,
    galleryPhotos,
    data.steps,
    stepImages,
  );
  try {
    const { hasNutrition, resolvedTagNames } = await resolveRecipeWriteFields(data);

    return await prisma.recipe.create({
      data: {
        title: data.title,
        description: data.description,
        servingsBase: data.servingsBase,
        prepTimeMinutes: data.prepTimeMinutes,
        cookTimeMinutes: data.cookTimeMinutes,
        sourceUrl: data.sourceUrl,
        videoUrl: data.videoUrl,
        equipment: data.equipment,
        photoUrl,
        createdById: userId,
        ingredients: {
          create: data.ingredients.map((ing, index) => ({ ...ing, sortOrder: index })),
        },
        steps: {
          create: data.steps.map((step, index) => ({
            ...step,
            imageFilename: stepImageFilenames[index],
            sortOrder: index,
          })),
        },
        tags: {
          connectOrCreate: resolvedTagNames.map((name) => ({
            where: { name },
            create: { name },
          })),
        },
        images: {
          create: [...galleryExisting, ...galleryFilenames].map((filename, index) => ({ filename, sortOrder: index })),
        },
        ...(hasNutrition && { nutrition: { create: data.nutrition } }),
      },
    });
  } catch (err) {
    // the DB write failed (e.g. a concurrent save racing on a new tag name): the files written
    // above are referenced by nothing, remove them instead of leaving them on disk forever
    await Promise.all(saved.map(deleteUpload));
    throw err;
  }
}

export const recipeForUpdate = { images: { orderBy: { sortOrder: "asc" as const } }, nutrition: true, steps: true };
type ExistingRecipe = Prisma.RecipeGetPayload<{ include: typeof recipeForUpdate }>;

/** Sostituisce la ricetta esistente. Lancia UploadError se un file non è valido. */
export async function updateRecipe(existing: ExistingRecipe, write: RecipeWrite) {
  const { data, photo, existingPhotoUrl, galleryPhotos, galleryExisting, stepImages } = write;
  const id = existing.id;
  // le righe RecipeImage/Step sono full-replace (economiche); solo i FILE non più referenziati
  // da nessuna delle due parti vengono cancellati da disco — un fotogramma reel può comparire
  // sia in galleria che come immagine di uno step, quindi va risolto tutto prima di cancellare
  // qualsiasi cosa, altrimenti si rischia di cancellare un file ancora usato dall'altra parte
  const { photoUrl, galleryFilenames: newFilenames, stepImageFilenames, saved } = await uploadRecipeImages(
    photo,
    existingPhotoUrl,
    galleryPhotos,
    data.steps,
    stepImages,
  );
  // ponytail: le foto già caricate restano prima delle nuove; un ordine misto va riordinato dopo il salvataggio
  const orderedFilenames = [...galleryExisting, ...newFilenames];

  let recipe;
  try {
    const { hasNutrition, resolvedTagNames } = await resolveRecipeWriteFields(data);

    recipe = await prisma.recipe.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        servingsBase: data.servingsBase,
        prepTimeMinutes: data.prepTimeMinutes,
        cookTimeMinutes: data.cookTimeMinutes,
        sourceUrl: data.sourceUrl,
        videoUrl: data.videoUrl,
        equipment: data.equipment,
        photoUrl,
        ingredients: {
          deleteMany: {},
          create: data.ingredients.map((ing, index) => ({ ...ing, sortOrder: index })),
        },
        steps: {
          deleteMany: {},
          create: data.steps.map((step, index) => ({
            ...step,
            imageFilename: stepImageFilenames[index],
            sortOrder: index,
          })),
        },
        tags: {
          set: [],
          connectOrCreate: resolvedTagNames.map((name) => ({
            where: { name },
            create: { name },
          })),
        },
        images: {
          deleteMany: {},
          create: orderedFilenames.map((filename, index) => ({ filename, sortOrder: index })),
        },
        nutrition: hasNutrition
          ? { upsert: { create: data.nutrition, update: data.nutrition } }
          : existing.nutrition
            ? { delete: true }
            : undefined,
      },
    });
  } catch (err) {
    // DB write failed: the files just written are referenced by nothing, remove them
    await Promise.all(saved.map(deleteUpload));
    throw err;
  }

  // file cancellati solo dopo l'update riuscito: se il DB fallisce, nessun file referenziato sparisce
  const stillReferenced = new Set([photoUrl, ...orderedFilenames, ...stepImageFilenames]);
  await deleteUnreferencedUploads(
    recipeFilenames(existing).filter((f) => !stillReferenced.has(f)),
    id,
  );
  await deleteOrphanTags();
  return recipe;
}

/** Elimina la ricetta e i suoi file. false se non esiste. */
export async function deleteRecipe(id: string) {
  const existing = await prisma.recipe.findUnique({
    where: { id },
    include: { images: true, steps: true, cookLogs: { select: { photoFilename: true } } },
  });
  if (!existing) return false;
  await prisma.recipe.delete({ where: { id } });
  await deleteUnreferencedUploads(recipeFilenames(existing), id);
  // foto delle cotture: sempre upload propri, mai condivisi
  await Promise.all(existing.cookLogs.map((log) => deleteUpload(log.photoFilename)));
  await deleteOrphanTags();
  return true;
}

export async function setFavorite(userId: string, recipeId: string, favorite: boolean) {
  if (favorite) {
    await prisma.favorite.upsert({
      where: { userId_recipeId: { userId, recipeId } },
      create: { userId, recipeId },
      update: {},
    });
  } else {
    await prisma.favorite.deleteMany({ where: { userId, recipeId } });
  }
}

/** Sposta le ricette di mergeId su keepId ed elimina mergeId. false se uno dei due tag non esiste. */
export async function mergeTags(keepId: string, mergeId: string) {
  const mergeTag = await prisma.tag.findUnique({ where: { id: mergeId }, include: { recipes: { select: { id: true } } } });
  const keepTag = await prisma.tag.findUnique({ where: { id: keepId }, select: { id: true } });
  if (!mergeTag || !keepTag) return false;
  await prisma.$transaction([
    ...mergeTag.recipes.map((recipe) =>
      prisma.recipe.update({
        where: { id: recipe.id },
        data: { tags: { connect: { id: keepId }, disconnect: { id: mergeId } } },
      }),
    ),
    prisma.tag.delete({ where: { id: mergeId } }),
  ]);
  return true;
}

export class ImportFetchError extends Error {}

const VISION_MIME_TYPES = new Set<VisionImage["mediaType"]>(["image/jpeg", "image/png", "image/gif", "image/webp"]);

/** Bozza di ricetta da una pagina web: JSON-LD + AI, cover e immagini step salvate in UPLOAD_DIR.
 * Lancia ImportFetchError se la pagina non si scarica, AiTaskError se l'estrazione fallisce. */
export async function importFromLink(url: string, onStage: (stage: string) => void, signal: AbortSignal) {
  onStage("Scaricando pagina...");
  let html: string;
  try {
    const res = await fetchPublic(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (err) {
    console.error("import/link: fetch pagina fallito", url, err);
    throw new ImportFetchError("Impossibile scaricare la pagina. Controlla il link e riprova.");
  }

  const jsonLd = extractJsonLdRecipe(html, url);

  const coverFetched = jsonLd?.imageUrl ? await fetchImageBuffer(jsonLd.imageUrl) : null;
  const stepFetched = jsonLd?.stepImageUrls
    ? await Promise.all(jsonLd.stepImageUrls.map((u) => (u ? fetchImageBuffer(u) : Promise.resolve(null))))
    : [];

  // Stessa origine e ordine delle immagini passate al modello: image_index nei passaggi
  // estratti fa riferimento a posizioni in questo array, non nell'ordine dei passaggi JSON-LD
  const visionSources = [coverFetched, ...stepFetched]
    .filter((f): f is { buffer: Buffer; contentType: string } => f != null)
    .filter((f) => VISION_MIME_TYPES.has(f.contentType as VisionImage["mediaType"]))
    .slice(0, MAX_VISION_IMAGES);
  const visionImages: VisionImage[] = visionSources.map((f) => ({
    data: f.buffer,
    mediaType: f.contentType as VisionImage["mediaType"],
  }));

  onStage("Estraendo ricetta...");
  const { recipe, provider } = await extractRecipe(htmlToText(html), visionImages);
  const photoUrl = coverFetched ? await saveUploadFromBuffer(coverFetched.buffer, coverFetched.contentType) : null;
  const visionFilenames = await Promise.all(
    visionSources.map((f) => (f === coverFetched ? photoUrl : saveUploadFromBuffer(f.buffer, f.contentType))),
  );
  return {
    ...recipe,
    servings: jsonLd?.servings ?? recipe.servings,
    nutrition: jsonLd?.nutrition ?? recipe.nutrition,
    steps: resolveStepImages(recipe.steps, visionFilenames),
    photoUrl,
    provider,
  };
}
