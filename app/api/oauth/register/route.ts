import { registerClient } from "@/lib/oauth/clients";
import { corsJson, corsPreflight } from "@/lib/oauth/authorize";
import { isRateLimited, recordAttempt } from "@/lib/rateLimit";

const WINDOW_MS = 60 * 60_000;

// Dynamic Client Registration (RFC 7591): endpoint pubblico, limitato per IP
export async function POST(request: Request) {
  const key = `oauth-register:${request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"}`;
  if (isRateLimited(key, 20, WINDOW_MS)) return corsJson({ error: "slow_down" }, 429);
  recordAttempt(key, WINDOW_MS);
  const client = await registerClient(await request.json().catch(() => null));
  if (!client) return corsJson({ error: "invalid_client_metadata", error_description: "redirect_uris non validi" }, 400);
  return corsJson(client, 201);
}

export const OPTIONS = corsPreflight;
