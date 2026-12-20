import { prisma } from "@/lib/db";
import { hashToken, newToken, normalizeScopes, type Scope } from "@/lib/oauth/tokens";
import { redirectUriMatches, resolveClient } from "@/lib/oauth/clients";

const CODE_TTL_MS = 60_000;

/** Header CORS per gli endpoint OAuth: i client MCP che girano nel browser (es. Inspector) li chiamano cross-origin. */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
};

export function corsJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } });
}

export function corsPreflight() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export const mcpResource = (origin: string) => `${origin}/api/mcp`;

export type AuthorizeRequest = {
  client: { clientId: string; name: string };
  redirectUri: string;
  codeChallenge: string;
  scopes: Scope[];
  state: string | null;
  resource: string | null;
};

/** Valida i parametri di /oauth/authorize. Gli errori su client o redirect_uri non si possono
 * rimandare al client (redirect non fidato): vanno mostrati all'utente. */
export async function parseAuthorizeRequest(
  params: Record<string, string | undefined>,
  origin: string,
): Promise<{ ok: AuthorizeRequest } | { error: string }> {
  const { client_id, redirect_uri, response_type, code_challenge, code_challenge_method, scope, state, resource } = params;
  if (!client_id || !redirect_uri) return { error: "Richiesta incompleta: mancano client_id o redirect_uri." };
  const client = await resolveClient(client_id);
  if (!client) return { error: "App sconosciuta: registrazione del client non valida." };
  if (!redirectUriMatches(client.redirectUris, redirect_uri)) return { error: "Indirizzo di ritorno non registrato per questa app." };
  if (response_type !== "code") return { error: "response_type non supportato (serve code)." };
  if (!code_challenge || code_challenge_method !== "S256") return { error: "PKCE S256 obbligatorio." };
  if (resource && !resource.startsWith(origin)) return { error: "Risorsa richiesta non appartiene a questo server." };
  // nessuno scope richiesto = accesso completo, come l'app
  const scopes = scope ? normalizeScopes(scope) : normalizeScopes("fatto:write");
  if (scopes.length === 0) return { error: "Nessun permesso valido richiesto." };
  return {
    ok: { client: { clientId: client.clientId, name: client.name }, redirectUri: redirect_uri, codeChallenge: code_challenge, scopes, state: state ?? null, resource: resource ?? null },
  };
}

/** URL di ritorno al client con il codice (approvato) o access_denied. */
export async function finishAuthorize(req: AuthorizeRequest, userId: string, approved: boolean, issuer: string) {
  const url = new URL(req.redirectUri);
  if (approved) {
    const code = newToken("code");
    await prisma.oAuthCode.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await prisma.oAuthCode.create({
      data: {
        codeHash: hashToken(code),
        clientId: req.client.clientId,
        userId,
        redirectUri: req.redirectUri,
        codeChallenge: req.codeChallenge,
        scopes: req.scopes,
        resource: req.resource,
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });
    url.searchParams.set("code", code);
  } else {
    url.searchParams.set("error", "access_denied");
  }
  if (req.state) url.searchParams.set("state", req.state);
  url.searchParams.set("iss", issuer);
  return url.toString();
}

/** Consuma il codice (monouso): null se sconosciuto, scaduto o già usato. */
export async function consumeCode(code: string) {
  const codeHash = hashToken(code);
  const row = await prisma.oAuthCode.findUnique({ where: { codeHash }, include: { client: true } });
  if (!row) return null;
  const { count } = await prisma.oAuthCode.deleteMany({ where: { codeHash } });
  if (count === 0 || row.expiresAt < new Date()) return null;
  return row;
}
