import { prisma } from "@/lib/db";

export type PersonalToken = { id: string; name: string; prefix: string; scopes: string[]; createdAt: string; lastUsedAt: string | null };
export type ConnectedApp = { clientId: string; name: string; scopes: string[]; connectedAt: string; lastUsedAt: string | null };

/** Token personali e app OAuth collegate (refresh token attivi) dell'utente, per Impostazioni › Connessioni AI. */
export async function listConnections(userId: string) {
  const [tokens, refresh, access] = await Promise.all([
    prisma.apiToken.findMany({ where: { userId, clientId: null }, orderBy: { createdAt: "desc" } }),
    prisma.oAuthRefreshToken.findMany({ where: { userId, expiresAt: { gt: new Date() } }, include: { client: true }, orderBy: { createdAt: "asc" } }),
    prisma.apiToken.groupBy({ by: ["clientId"], where: { userId, clientId: { not: null } }, _max: { lastUsedAt: true } }),
  ]);
  const apps = new Map<string, ConnectedApp>();
  for (const r of refresh) {
    apps.set(r.clientId, {
      clientId: r.clientId,
      name: r.client.name,
      scopes: r.scopes,
      connectedAt: (apps.get(r.clientId)?.connectedAt ?? r.createdAt.toISOString()),
      lastUsedAt: access.find((a) => a.clientId === r.clientId)?._max.lastUsedAt?.toISOString() ?? null,
    });
  }
  return {
    tokens: tokens.map((t): PersonalToken => ({
      id: t.id,
      name: t.name,
      prefix: t.prefix,
      scopes: t.scopes,
      createdAt: t.createdAt.toISOString(),
      lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
    })),
    apps: [...apps.values()],
  };
}
