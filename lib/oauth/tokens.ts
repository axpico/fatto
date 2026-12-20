import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";

export const SCOPES = ["fatto:read", "fatto:write"] as const;
export type Scope = (typeof SCOPES)[number];

export const ACCESS_TTL_MS = 60 * 60_000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;
const LAST_USED_THROTTLE_MS = 60_000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Random opaque token with a readable prefix (fatto_pat_, fatto_at_, fatto_rt_). */
export function newToken(kind: "pat" | "at" | "rt" | "code"): string {
  return `fatto_${kind}_${randomBytes(32).toString("base64url")}`;
}

/** Keeps only known scopes; read is implied by write. */
export function normalizeScopes(raw: string[] | string | null | undefined): Scope[] {
  const list = (Array.isArray(raw) ? raw : (raw ?? "").split(" ")).filter((s): s is Scope => (SCOPES as readonly string[]).includes(s));
  const set = new Set<Scope>(list);
  if (set.has("fatto:write")) set.add("fatto:read");
  return SCOPES.filter((s) => set.has(s));
}

export async function createPersonalToken(userId: string, name: string, scopes: Scope[]) {
  const token = newToken("pat");
  const row = await prisma.apiToken.create({
    data: { userId, name, tokenHash: hashToken(token), prefix: token.slice(0, 14), scopes: normalizeScopes(scopes) },
  });
  return { token, id: row.id };
}

/** Access + refresh token pair for an OAuth client. */
export async function issueOAuthTokens(userId: string, clientId: string, clientName: string, scopes: Scope[], resource: string | null) {
  const access = newToken("at");
  const refresh = newToken("rt");
  const now = Date.now();
  await prisma.$transaction([
    prisma.apiToken.create({
      data: { userId, clientId, name: clientName, tokenHash: hashToken(access), prefix: access.slice(0, 13), scopes, expiresAt: new Date(now + ACCESS_TTL_MS) },
    }),
    prisma.oAuthRefreshToken.create({
      data: { tokenHash: hashToken(refresh), clientId, userId, scopes, resource, expiresAt: new Date(now + REFRESH_TTL_MS) },
    }),
  ]);
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_MS / 1000, refresh_token: refresh, scope: scopes.join(" ") };
}

export type VerifiedToken = { userId: string; scopes: Scope[]; clientId: string | null; expiresAt: Date | null };

/** Looks up a bearer token (personal or OAuth access). Null if unknown or expired. */
export async function verifyBearer(token: string): Promise<VerifiedToken | null> {
  if (!token.startsWith("fatto_pat_") && !token.startsWith("fatto_at_")) return null;
  const row = await prisma.apiToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || (row.expiresAt && row.expiresAt < new Date())) return null;
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > LAST_USED_THROTTLE_MS) {
    await prisma.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  }
  return { userId: row.userId, scopes: normalizeScopes(row.scopes), clientId: row.clientId, expiresAt: row.expiresAt };
}

/** Refresh-token rotation: the old refresh token is consumed (single use) and a new pair issued. */
export async function rotateRefreshToken(refresh: string, clientId: string) {
  const tokenHash = hashToken(refresh);
  const row = await prisma.oAuthRefreshToken.findUnique({ where: { tokenHash }, include: { client: true } });
  if (!row || row.clientId !== clientId || row.expiresAt < new Date()) return null;
  // deleteMany so a concurrent second use finds count 0 instead of throwing
  const { count } = await prisma.oAuthRefreshToken.deleteMany({ where: { tokenHash } });
  if (count === 0) return null;
  return issueOAuthTokens(row.userId, clientId, row.client.name, normalizeScopes(row.scopes), row.resource);
}
