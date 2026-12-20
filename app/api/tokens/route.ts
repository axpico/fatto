import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { createPersonalToken } from "@/lib/oauth/tokens";
import { listConnections } from "@/lib/oauth/connections";

const MAX_TOKENS = 20;

export async function GET() {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;
  return Response.json(await listConnections(user.id));
}

const createSchema = z.object({ name: z.string().trim().min(1).max(60), write: z.boolean() });

// Il token in chiaro esce solo in questa risposta: nel DB resta lo sha256
export async function POST(request: Request) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Nome non valido" }, { status: 400 });
  if ((await prisma.apiToken.count({ where: { userId: user.id, clientId: null } })) >= MAX_TOKENS) {
    return Response.json({ error: `Massimo ${MAX_TOKENS} token: revocane uno` }, { status: 400 });
  }
  const { token } = await createPersonalToken(user.id, parsed.data.name, parsed.data.write ? ["fatto:write"] : ["fatto:read"]);
  return Response.json({ token }, { status: 201 });
}

const revokeSchema = z.union([z.object({ id: z.string().min(1) }), z.object({ clientId: z.string().min(1) })]);

// Revoca un token personale (id) o tutto l'accesso di un'app OAuth (clientId)
export async function DELETE(request: Request) {
  const { user, unauthorized } = await requireApiUser();
  if (unauthorized) return unauthorized;
  const parsed = revokeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Dati non validi" }, { status: 400 });
  if ("id" in parsed.data) {
    await prisma.apiToken.deleteMany({ where: { id: parsed.data.id, userId: user.id, clientId: null } });
  } else {
    const { clientId } = parsed.data;
    await prisma.$transaction([
      prisma.apiToken.deleteMany({ where: { userId: user.id, clientId } }),
      prisma.oAuthRefreshToken.deleteMany({ where: { userId: user.id, clientId } }),
      prisma.oAuthCode.deleteMany({ where: { userId: user.id, clientId } }),
    ]);
  }
  return Response.json({ ok: true });
}
