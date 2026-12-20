import { publicOrigin } from "@/lib/oauth/clients";
import { corsJson, corsPreflight, mcpResource } from "@/lib/oauth/authorize";
import { SCOPES } from "@/lib/oauth/tokens";

// RFC 9728: i client MCP scoprono qui l'authorization server (anche con suffisso /api/mcp)
export function GET(request: Request) {
  const origin = publicOrigin(request);
  return corsJson({
    resource: mcpResource(origin),
    authorization_servers: [origin],
    scopes_supported: SCOPES,
    bearer_methods_supported: ["header"],
    resource_name: "Fatto",
  });
}

export const OPTIONS = corsPreflight;
