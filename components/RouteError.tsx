"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="page-shell">
      <div className="border-t border-border py-12 sm:py-16">
        <Icon icon={TriangleAlert} size="xl" className="mb-4 text-muted-foreground" />
        <h1 className="page-title">Qualcosa è andato storto</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">{`Riprova, oppure torna alle ricette.${error.digest ? ` Codice: ${error.digest}` : ""}`}</p>
        <div className="mt-6">
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => retry()}>
              Riprova
            </Button>
            <Link href="/" className={buttonClasses("secondary", "md")}>
              Torna alle ricette
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
