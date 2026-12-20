import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { originFromHeaders } from "@/lib/oauth/clients";
import { parseAuthorizeRequest } from "@/lib/oauth/authorize";
import { ConsentForm } from "./ConsentForm";

export const metadata: Metadata = { title: "Collega un'app AI" };

const SCOPE_LABEL = {
  "fatto:read": "Leggere ricette, tag, preferiti e cotture",
  "fatto:write": "Creare, modificare ed eliminare ricette e cotture",
} as const;

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const raw = await searchParams;
  const params = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v : undefined]));
  const result = await parseAuthorizeRequest(params, originFromHeaders(await headers(), "localhost"));

  return (
    <main className="page-shell flex min-h-dvh max-w-md flex-col justify-center gap-6">
      {"error" in result ? (
        <>
          <h1 className="page-title">Collegamento non valido</h1>
          <p className="text-sm text-muted-foreground">{result.error}</p>
        </>
      ) : (
        <>
          <h1 className="page-title">Collegare {result.ok.client.name}?</h1>
          <p className="text-sm text-muted-foreground">
            <strong className="text-foreground">{result.ok.client.name}</strong> potrà accedere a Fatto come{" "}
            <strong className="text-foreground">{user.name}</strong>. Dopo l&apos;approvazione tornerai su{" "}
            <strong className="break-all text-foreground">{new URL(result.ok.redirectUri).host || result.ok.redirectUri}</strong>.
          </p>
          <ul className="divide-y divide-border border-y border-border text-sm">
            {result.ok.scopes.map((s) => (
              <li key={s} className="py-3">
                {SCOPE_LABEL[s]}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Puoi revocare l&apos;accesso in qualsiasi momento da Impostazioni › Connessioni AI.</p>
          <ConsentForm params={params} />
        </>
      )}
    </main>
  );
}
