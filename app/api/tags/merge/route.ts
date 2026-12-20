import { z } from "zod";
import { requireApiAdmin } from "@/lib/auth";
import { mergeTags } from "@/lib/services/recipes";

const mergeSchema = z.object({ keepId: z.string().min(1), mergeId: z.string().min(1) });

export async function POST(request: Request) {
  const { unauthorized } = await requireApiAdmin();
  if (unauthorized) return unauthorized;

  const body = await request.json().catch(() => null);
  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success || parsed.data.keepId === parsed.data.mergeId) {
    return Response.json({ error: "Richiesta di unione non valida" }, { status: 400 });
  }
  const { keepId, mergeId } = parsed.data;

  if (!(await mergeTags(keepId, mergeId))) return Response.json({ error: "Tag non trovato" }, { status: 404 });

  return Response.json({ ok: true });
}
