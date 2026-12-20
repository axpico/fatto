"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/ErrorBanner";

// fetch + location.assign invece di un <form>: la CSP form-action 'self' bloccherebbe il redirect verso il client
export function ConsentForm({ params }: { params: Record<string, string | undefined> }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(approve: boolean) {
    setPending(true);
    setError(null);
    try {
      const clean = Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => e[1] != null));
      const res = await fetch("/api/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approve, params: clean }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Errore");
      window.location.assign(body.redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" disabled={pending} onClick={() => decide(false)}>
          Rifiuta
        </Button>
        <Button className="flex-1" disabled={pending} onClick={() => decide(true)}>
          Consenti
        </Button>
      </div>
    </div>
  );
}
