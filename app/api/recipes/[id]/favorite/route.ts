import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { setFavorite } from "@/lib/services/recipes";
import { findOrNotFound, type RouteParams } from "@/lib/apiRoute";

type Params = RouteParams<{ id: string }>;

const patchSchema = z.object({ favorite: z.boolean() });

export async function PATCH(request: Request, { params }: Params) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Dati non validi" }, { status: 400 });
  }

  const { notFound } = await findOrNotFound(() => prisma.recipe.findUnique({ where: { id } }), "Ricetta non trovata");
  if (notFound) return notFound;

  await setFavorite(user.id, id, parsed.data.favorite);

  return Response.json({ favorite: parsed.data.favorite });
}
