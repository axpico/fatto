import { verifyPkce } from "@/lib/oauth/pkce";
import { consumeCode, corsJson, corsPreflight } from "@/lib/oauth/authorize";
import { issueOAuthTokens, normalizeScopes, rotateRefreshToken } from "@/lib/oauth/tokens";
import { redirectUriMatches } from "@/lib/oauth/clients";

const fail = (error: string, error_description?: string) => corsJson({ error, error_description }, 400);

// Token endpoint (OAuth 2.1): client pubblici, PKCE obbligatorio, refresh token a rotazione
export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  const raw = type.includes("application/json")
    ? await request.json().catch(() => ({}))
    : Object.fromEntries(await request.formData().catch(() => new FormData()));
  const p = Object.fromEntries(Object.entries(raw ?? {}).map(([k, v]) => [k, typeof v === "string" ? v : undefined]));

  if (p.grant_type === "authorization_code") {
    if (!p.code || !p.code_verifier || !p.client_id || !p.redirect_uri) return fail("invalid_request");
    const row = await consumeCode(p.code);
    if (
      !row ||
      row.clientId !== p.client_id ||
      !redirectUriMatches([row.redirectUri], p.redirect_uri) ||
      !verifyPkce(p.code_verifier, row.codeChallenge)
    ) {
      return fail("invalid_grant");
    }
    return corsJson(await issueOAuthTokens(row.userId, row.clientId, row.client.name, normalizeScopes(row.scopes), row.resource));
  }

  if (p.grant_type === "refresh_token") {
    if (!p.refresh_token || !p.client_id) return fail("invalid_request");
    const tokens = await rotateRefreshToken(p.refresh_token, p.client_id);
    return tokens ? corsJson(tokens) : fail("invalid_grant");
  }

  return fail("unsupported_grant_type");
}

export const OPTIONS = corsPreflight;
