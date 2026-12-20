"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, KeyRound, Plug, Trash2 } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog, type ConfirmDialogHandle } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { loadJson, reportIfFailed } from "@/lib/clientFetch";
import type { ConnectedApp, PersonalToken } from "@/lib/oauth/connections";

type Connections = { tokens: PersonalToken[]; apps: ConnectedApp[] };

const groupTitle = "section-title border-b-2 border-foreground pb-1";
const row = "flex min-h-14 items-center justify-between gap-4 py-3";

function formatDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "mai";
}

function CopyField({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-surface-secondary px-3 py-2 text-xs">{value}</code>
      <Button
        variant="secondary"
        size="icon"
        aria-label={`Copia ${label}`}
        onClick={() => navigator.clipboard.writeText(value).then(() => toast.success("Copiato"), () => toast.error("Copia non riuscita"))}
      >
        <Icon icon={Copy} size="sm" />
      </Button>
    </div>
  );
}

export function AiConnectionsManager({ mcpUrl }: { mcpUrl: string }) {
  const toast = useToast();
  const [data, setData] = useState<Connections | null>(null);
  const [name, setName] = useState("");
  const [write, setWrite] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newToken, setNewToken] = useState<string | null>(null);
  const revokeDialogRef = useRef<ConfirmDialogHandle>(null);

  function load() {
    loadJson<Connections>("/api/tokens", toast, setData);
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- toast identity is stable, omitted to avoid re-running the load on every render
  useEffect(load, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    const res = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, write }),
    });
    setCreating(false);
    if (await reportIfFailed(res, toast)) return;
    setNewToken((await res.json()).token);
    setName("");
    load();
  }

  async function revoke(body: { id: string } | { clientId: string }) {
    if (!(await revokeDialogRef.current?.open())) return;
    const res = await fetch("/api/tokens", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (await reportIfFailed(res, toast)) return;
    toast.success("Accesso revocato");
    load();
  }

  const shownToken = newToken ?? "<token>";

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className={groupTitle}>Indirizzo del server MCP</h2>
        <CopyField value={mcpUrl} label="indirizzo MCP" />
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Claude.ai / app Claude:</strong> Impostazioni › Connettori › Aggiungi connettore
            personalizzato, incolla l&apos;indirizzo e accedi con Fatto quando richiesto.
          </p>
          <p>
            <strong className="text-foreground">ChatGPT:</strong> Impostazioni › App e connettori › Modalità sviluppatore › Crea,
            incolla l&apos;indirizzo, autenticazione OAuth.
          </p>
          <p>
            <strong className="text-foreground">Claude Code, Cursor e altri:</strong> crea un token qui sotto e usalo come header
            Authorization.
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className={groupTitle}>Token personali</h2>
        <form onSubmit={create} className="space-y-3">
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome (es. Claude Code sul portatile)" maxLength={60} required aria-label="Nome del token" />
            <Button type="submit" disabled={creating || !name.trim()}>
              {creating ? <Spinner /> : <Icon icon={KeyRound} size="sm" />}
              Crea
            </Button>
          </div>
          <Checkbox label="Può anche creare, modificare ed eliminare ricette" checked={write} onChange={(e) => setWrite(e.target.checked)} />
        </form>

        {newToken && (
          <div className="space-y-2 rounded-md border border-border-strong p-3">
            <p className="text-sm font-medium text-foreground">Copia il token adesso: non sarà più mostrato.</p>
            <CopyField value={newToken} label="token" />
          </div>
        )}

        <div className="space-y-1 text-sm text-muted-foreground">
          <p>Claude Code:</p>
          <CopyField value={`claude mcp add --transport http fatto ${mcpUrl} --header "Authorization: Bearer ${shownToken}"`} label="comando Claude Code" />
        </div>

        {data === null ? (
          <Spinner />
        ) : data.tokens.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessun token.</p>
        ) : (
          <ul className="divide-y divide-border border-b border-border">
            {data.tokens.map((t) => (
              <li key={t.id} className={row}>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className="truncate">{t.name}</span>
                    <Badge>{t.scopes.includes("fatto:write") ? "lettura e scrittura" : "solo lettura"}</Badge>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t.prefix}… · creato {formatDate(t.createdAt)} · ultimo uso {formatDate(t.lastUsedAt)}
                  </p>
                </div>
                <Button variant="destructive" size="icon" aria-label={`Revoca ${t.name}`} onClick={() => revoke({ id: t.id })}>
                  <Icon icon={Trash2} size="sm" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className={groupTitle}>App collegate</h2>
        {data === null ? null : data.apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna app collegata con OAuth.</p>
        ) : (
          <ul className="divide-y divide-border border-b border-border">
            {data.apps.map((a) => (
              <li key={a.clientId} className={row}>
                <div className="flex min-w-0 items-center gap-3">
                  <Icon icon={Plug} size="md" className="text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">{a.name}</p>
                    <p className="text-xs text-muted-foreground">
                      collegata {formatDate(a.connectedAt)} · ultimo uso {formatDate(a.lastUsedAt)}
                    </p>
                  </div>
                </div>
                <Button variant="destructive" size="sm" onClick={() => revoke({ clientId: a.clientId })}>
                  Scollega
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        ref={revokeDialogRef}
        title="Revocare l'accesso?"
        description="L'app o lo strumento che usa questo accesso non potrà più leggere né modificare il ricettario."
        confirmLabel="Revoca"
        confirmVariant="destructive"
      />
    </div>
  );
}
