import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { UploadError } from "@/lib/uploads";
import { parseRecipeFormData } from "@/lib/parseRecipeFormData";
import { createRecipe, searchRecipes } from "@/lib/services/recipes";

export async function GET(request: Request) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  // duplicate check before importing a link: is this source already saved?
  const sourceUrl = searchParams.get("sourceUrl")?.trim();
  if (sourceUrl) {
    const existing = await prisma.recipe.findMany({
      where: { OR: [{ sourceUrl }, { videoUrl: sourceUrl }] },
      select: { id: true, title: true },
      take: 1,
    });
    return Response.json(existing);
  }
  return Response.json(await searchRecipes(user.id, searchParams));
}

export async function POST(request: Request) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const parsed = parseRecipeFormData(await request.formData());
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  try {
    return Response.json(await createRecipe(user.id, parsed), { status: 201 });
  } catch (err) {
    if (err instanceof UploadError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
