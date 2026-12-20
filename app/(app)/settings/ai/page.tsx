import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { originFromHeaders } from "@/lib/oauth/clients";
import { AiConnectionsManager } from "@/components/AiConnectionsManager";

export const metadata: Metadata = { title: "Connessioni AI" };

export default async function AiConnectionsPage() {
  await requireUser();
  const mcpUrl = `${originFromHeaders(await headers(), "localhost")}/api/mcp`;

  return (
    <div className="page-shell max-w-2xl space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Connessioni AI</h1>
          <p className="page-description">
            Usa il ricettario da Claude, ChatGPT o altri assistenti AI: cercare, creare, importare e modificare ricette parlando.
          </p>
        </div>
      </div>
      <AiConnectionsManager mcpUrl={mcpUrl} />
    </div>
  );
}
