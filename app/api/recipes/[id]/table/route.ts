import { requireApiUser } from "@/lib/auth";
import type { RouteParams } from "@/lib/apiRoute";
import { recipeTable } from "@/lib/services/recipeTable";

type Params = RouteParams<{ id: string }>;

export async function GET(_request: Request, { params }: Params) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const result = await recipeTable(user.id, id);
  return result ? Response.json(result) : Response.json({ error: "Ricetta non trovata" }, { status: 404 });
}
