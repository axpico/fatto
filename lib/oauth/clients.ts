import { randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { fetchPublic } from "@/lib/urlSafety";

// Schemi che non devono mai ricevere un codice: eseguono o leggono contenuto invece di navigare
const BLOCKED_SCHEMES = new Set(["javascript:", "data:", "file:", "vbscript:", "about:", "blob:", "ftp:"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CIMD_TTL_MS = 24 * 60 * 60_000;

/** Origine pubblica dell'app: PUBLIC_URL se impostata, altrimenti quella della richiesta (header del proxy inclusi). */
export function publicOrigin(req: Request): string {
  const url = new URL(req.url);
  return originFromHeaders(req.headers, url.host, url.protocol.replace(":", ""));
}

/** Come publicOrigin, per i Server Component (headers() di next/headers). */
export function originFromHeaders(headers: Headers, fallbackHost: string, fallbackProto = "http"): string {
  if (env.PUBLIC_URL) return env.PUBLIC_URL;
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? fallbackHost;
  const proto = headers.get("x-forwarded-proto") ?? fallbackProto;
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

/** https ovunque, http solo su loopback (app desktop/CLI), schemi privati delle app native (es. cursor://). */
export function isAllowedRedirectUri(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return LOOPBACK_HOSTS.has(url.hostname);
  return !BLOCKED_SCHEMES.has(url.protocol);
}

/** Corrispondenza esatta; su loopback la porta può cambiare a ogni avvio del client (RFC 8252 §7.3). */
export function redirectUriMatches(registered: string[], requested: string): boolean {
  if (registered.includes(requested)) return true;
  let req: URL;
  try {
    req = new URL(requested);
  } catch {
    return false;
  }
  if (req.protocol !== "http:" || !LOOPBACK_HOSTS.has(req.hostname)) return false;
  return registered.some((r) => {
    try {
      const reg = new URL(r);
      return reg.protocol === "http:" && reg.hostname === req.hostname && reg.pathname === req.pathname && reg.search === req.search;
    } catch {
      return false;
    }
  });
}

const clientMetadataSchema = z.object({
  client_name: z.string().trim().min(1).max(100).optional(),
  redirect_uris: z.array(z.string().max(2000)).min(1).max(20),
});

/** Dynamic Client Registration (RFC 7591), solo client pubblici con PKCE. */
export async function registerClient(body: unknown) {
  const parsed = clientMetadataSchema.safeParse(body);
  if (!parsed.success || !parsed.data.redirect_uris.every(isAllowedRedirectUri)) return null;
  const client = await prisma.oAuthClient.create({
    data: {
      clientId: `fatto_client_${randomBytes(16).toString("base64url")}`,
      name: parsed.data.client_name ?? "App AI",
      redirectUris: parsed.data.redirect_uris,
      kind: "dcr",
    },
  });
  return {
    client_id: client.clientId,
    client_name: client.name,
    redirect_uris: client.redirectUris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
  };
}

/** Client registrato via DCR, oppure Client ID Metadata Document: client_id è un URL https da cui leggere i metadati. */
export async function resolveClient(clientId: string) {
  const cached = await prisma.oAuthClient.findUnique({ where: { clientId } });
  if (cached && (cached.kind === "dcr" || Date.now() - cached.createdAt.getTime() < CIMD_TTL_MS)) return cached;
  if (!clientId.startsWith("https://")) return null;
  try {
    const res = await fetchPublic(clientId, { signal: AbortSignal.timeout(5000), maxBytes: 64_000 });
    if (!res.ok) return null;
    const doc = await res.json();
    const parsed = clientMetadataSchema.extend({ client_id: z.literal(clientId) }).safeParse(doc);
    if (!parsed.success || !parsed.data.redirect_uris.every(isAllowedRedirectUri)) return null;
    const data = { name: parsed.data.client_name ?? new URL(clientId).hostname, redirectUris: parsed.data.redirect_uris, kind: "cimd", createdAt: new Date() };
    return await prisma.oAuthClient.upsert({ where: { clientId }, create: { clientId, ...data }, update: data });
  } catch (err) {
    console.error("oauth: client metadata document non leggibile", clientId, err);
    return null;
  }
}
