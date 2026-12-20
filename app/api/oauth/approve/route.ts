import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { publicOrigin } from "@/lib/oauth/clients";
import { finishAuthorize, parseAuthorizeRequest } from "@/lib/oauth/authorize";

const bodySchema = z.object({ approve: z.boolean(), params: z.record(z.string(), z.string()) });

// Consenso dalla pagina /oauth/authorize: rivalida tutto lato server e torna l'URL di ritorno.
// Il cookie di sessione è SameSite=Lax e il body è JSON: un altro sito non può approvare per l'utente.
export async function POST(request: Request) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dati non validi" }, { status: 400 });

  const origin = publicOrigin(request);
  const result = await parseAuthorizeRequest(parsed.data.params, origin);
  if ("error" in result) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ redirect: await finishAuthorize(result.ok, user.id, parsed.data.approve, origin) });
}
