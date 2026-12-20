import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { verifyBearer } from "@/lib/oauth/tokens";
import { publicOrigin } from "@/lib/oauth/clients";
import { MCP_INSTRUCTIONS, registerFattoTools } from "@/lib/mcp/server";

// Server MCP (Streamable HTTP, stateless) per Claude, ChatGPT e altri client AI.
// Auth: token personale (Impostazioni › Connessioni AI) o access token OAuth, sempre come Bearer.
const handler = createMcpHandler(registerFattoTools, {
  serverInfo: { name: "fatto", version: "1.0.0" },
  instructions: MCP_INSTRUCTIONS,
});

async function verifyToken(_req: Request, bearerToken?: string) {
  if (!bearerToken) return undefined;
  const t = await verifyBearer(bearerToken);
  if (!t) return undefined;
  return {
    token: bearerToken,
    clientId: t.clientId ?? "personal",
    scopes: t.scopes,
    ...(t.expiresAt && { expiresAt: Math.floor(t.expiresAt.getTime() / 1000) }),
    extra: { userId: t.userId },
  };
}

async function handle(request: Request) {
  const authed = withMcpAuth(handler, verifyToken, {
    required: true,
    resourceMetadataPath: "/.well-known/oauth-protected-resource",
    resourceUrl: publicOrigin(request),
  });
  return authed(request);
}

export { handle as GET, handle as POST, handle as DELETE };
