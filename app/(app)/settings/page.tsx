import Link from "next/link";
import { Bot, ChevronRight, Scale, Tags, User, Users } from "lucide-react";
import { Tapparella } from "@/components/icons";
import { Icon, type IconComponent } from "@/components/ui/Icon";
import { requireUser } from "@/lib/auth";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UnitToggle } from "@/components/UnitToggle";
import { LogoutButton } from "@/components/LogoutButton";

const groupTitle = "section-title border-b-2 border-foreground pb-1";
// plain document: rows separated by hairlines, no card around the group
const group = "divide-y divide-border border-b border-border";
const row = "flex min-h-14 items-center justify-between gap-4 py-3";

function RowLabel({ icon, children }: { icon: IconComponent; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-3 text-sm font-medium text-foreground">
      <Icon icon={icon} size="md" className="text-muted-foreground" />
      {children}
    </span>
  );
}

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <div className="page-shell max-w-2xl space-y-8">
      <h1 className="page-title">Impostazioni</h1>

      <section>
        <h2 className={groupTitle}>Account</h2>
        <div className={group}>
          <div className={row}>
            <div className="flex min-w-0 items-center gap-3">
              <Icon icon={User} size="md" className="text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{user.name}</p>
                <p className="truncate text-sm text-muted-foreground">{user.email}</p>
              </div>
            </div>
            <LogoutButton />
          </div>
        </div>
      </section>

      <section>
        <h2 className={groupTitle}>Preferenze</h2>
        <div className={group}>
          <div className={row}>
            <RowLabel icon={Tapparella}>Tema</RowLabel>
            <ThemeToggle />
          </div>
          <div className={row}>
            <RowLabel icon={Scale}>Unità di misura</RowLabel>
            <UnitToggle size="md" />
          </div>
          <Link href="/settings/ai" className={`${row} hover:bg-surface-secondary active:bg-surface-secondary`}>
            <RowLabel icon={Bot}>Connessioni AI</RowLabel>
            <Icon icon={ChevronRight} size="sm" className="text-muted-foreground" />
          </Link>
        </div>
      </section>

      {user.isAdmin && (
        <section>
          <h2 className={groupTitle}>Amministrazione</h2>
          <div className={group}>
            {([
              ["/settings/tags", "Tag simili", Tags],
              ["/settings/users", "Utenti", Users],
            ] as const).map(([href, label, icon]) => (
              <Link key={href} href={href} className={`${row} hover:bg-surface-secondary active:bg-surface-secondary`}>
                <RowLabel icon={icon}>{label}</RowLabel>
                <Icon icon={ChevronRight} size="sm" className="text-muted-foreground" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
