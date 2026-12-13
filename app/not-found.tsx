import Link from "next/link";
import { CircleOff } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function NotFound() {
  return (
    <div className="page-shell">
      <div className="border-t border-border py-12 sm:py-16">
        <Icon icon={CircleOff} size="xl" className="mb-4 text-muted-foreground" />
        <h1 className="page-title">Pagina non trovata</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Il link potrebbe essere sbagliato o la pagina non esiste più.</p>
        <div className="mt-6">
          <Link href="/" className={buttonClasses("primary", "md")}>
            Torna alle ricette
          </Link>
        </div>
      </div>
    </div>
  );
}
