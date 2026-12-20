import { publicOrigin } from "@/lib/oauth/clients";
import { corsJson, corsPreflight } from "@/lib/oauth/authorize";
import { SCOPES } from "@/lib/oauth/tokens";

// RFC 8414: endpoint OAuth dell'app; client registrati via CIMD (preferito) o DCR
export function GET(request: Request) {
  const issuer = publicOrigin(request);
  return corsJson({
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/api/oauth/token`,
    registration_endpoint: `${issuer}/api/oauth/register`,
    scopes_supported: SCOPES,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  });
}

export const OPTIONS = corsPreflight;
