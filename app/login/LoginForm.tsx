"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Tapparella } from "@/components/icons";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/ErrorBanner";
import { NETWORK_ERROR, reportIfFailed } from "@/lib/clientFetch";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    let res: Response;
    try {
      res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
    } catch {
      setError(NETWORK_ERROR);
      setLoading(false);
      return;
    }

    if (await reportIfFailed(res, { error: setError })) {
      setLoading(false);
      return;
    }

    router.push(next);
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-2">
      <div className="hour-block flex flex-1 items-end px-6 py-10 sm:px-10 lg:items-center">
        <h1 className="text-hero !text-hour-ink">Fatto</h1>
      </div>
      <div className="flex flex-1 items-center justify-center bg-background px-6 py-10">
        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon icon={Tapparella} size="md" className="text-hour-mark" /> Accedi al tuo ricettario.
          </p>

          {error && (
            <ErrorBanner>
              <span className="flex items-start gap-2">
                <Icon icon={TriangleAlert} size="sm" className="mt-0.5" /> <span>{error}</span>
              </span>
            </ErrorBanner>
          )}

          <Input
            id="email"
            label="Email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            id="password"
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" size="lg" disabled={loading} className="w-full">
            {loading ? "Accesso in corso..." : "Accedi"}
          </Button>
        </form>
      </div>
    </div>
  );
}
