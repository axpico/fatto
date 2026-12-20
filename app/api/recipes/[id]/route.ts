import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { UploadError } from "@/lib/uploads";
import { parseRecipeFormData } from "@/lib/parseRecipeFormData";
import { deleteRecipe, recipeForUpdate, updateRecipe } from "@/lib/services/recipes";
import { findOrNotFound, type RouteParams } from "@/lib/apiRoute";

type Params = RouteParams<{ id: string }>;

// Shared editing is intentional (family cookbook): any signed-in user may edit or delete any
// recipe, not only its creator.
export async function PATCH(request: Request, { params }: Params) {
  const { unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const { record: existing, notFound } = await findOrNotFound(
    () => prisma.recipe.findUnique({ where: { id }, include: recipeForUpdate }),
    "Ricetta non trovata",
  );
  if (notFound) return notFound;

  const parsed = parseRecipeFormData(await request.formData());
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  try {
    return Response.json(await updateRecipe(existing, parsed));
  } catch (err) {
    if (err instanceof UploadError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  if (!(await deleteRecipe(id))) return Response.json({ error: "Ricetta non trovata" }, { status: 404 });
  return Response.json({ ok: true });
}
