import type { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { checkImportRateLimit } from "@/lib/rateLimit";

/** Preambolo comune ai Route Handler di app/api/import: utente autenticato, poi rate limit.
 * Torna l'utente oppure la Response (401/429) da restituire subito. */
export async function guardImportRequest() {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return { user: null, error: unauthorized };
  const rateLimited = checkImportRateLimit(user.id);
  if (rateLimited) return { user: null, error: rateLimited };
  return { user, error: null };
}

/** guardImportRequest + parse JSON del body con zod (400 con invalidMessage se non valido). */
export async function parseImportRequest<S extends z.ZodType>(request: Request, schema: S, invalidMessage: string) {
  const guard = await guardImportRequest();
  if (guard.error) return { data: null, error: guard.error };
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return { data: null, error: Response.json({ error: invalidMessage }, { status: 400 }) };
  return { data: parsed.data as z.infer<S>, error: null };
}
