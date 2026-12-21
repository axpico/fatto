"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDownAZ, Clock3, Flame, History, Star, Timer } from "lucide-react";
import { Icon, type IconComponent } from "@/components/ui/Icon";
import { pillButtonClasses } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import { SortPillLabel } from "@/components/SortPillLabel";

// icons live here, not in the server page: component functions can't cross the server/client boundary
const SORT_ICONS: Record<string, IconComponent> = {
  recent: Clock3,
  "most-cooked": Flame,
  "top-rated": Star,
  stale: History,
  "prep-time": Timer,
  alpha: ArrowDownAZ,
};

type SortOption = { value: string; label: string; href: string };

export function SortFilterBar({
  sorts,
  activeSort,
  favoriteHref,
  favoritesOnly,
}: {
  sorts: SortOption[];
  activeSort: string;
  favoriteHref: string;
  favoritesOnly: boolean;
}) {
  const router = useRouter();

  return (
    <>
      {/* mobile: native select (bigger tap target, no cramped horizontal scroll) + favorite toggle */}
      <div className="flex gap-2 sm:hidden">
        <Select
          aria-label="Ordina per"
          value={activeSort}
          onChange={(e) => router.push(sorts.find((s) => s.value === e.target.value)?.href ?? "/")}
          className="min-h-9 py-1.5 text-sm"
        >
          {sorts.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
        <Link
          href={favoriteHref}
          aria-pressed={favoritesOnly}
          className={`${pillButtonClasses(favoritesOnly)} shrink-0 whitespace-nowrap`}
        >
          <Icon icon={Star} size="sm" /> Preferiti
        </Link>
      </div>

      {/* tablet/desktop: one pill row. Sorts scroll sideways if they don't fit; the favorite toggle is
          a filter, not a sort, so it sits apart after a rule and never scrolls out of view */}
      <div className="hidden items-center gap-2 sm:flex">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sorts.map((s) => (
            <Link
              key={s.value}
              href={s.href}
              aria-current={activeSort === s.value ? "true" : undefined}
              className={`${pillButtonClasses(activeSort === s.value)} shrink-0 px-2.5!`}
            >
              <SortPillLabel label={s.label} icon={SORT_ICONS[s.value]} />
            </Link>
          ))}
        </div>
        <span className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />
        <Link href={favoriteHref} aria-pressed={favoritesOnly} className={`${pillButtonClasses(favoritesOnly)} shrink-0 px-2.5!`} title="Preferiti">
          {/* star only: the 6 sorts then fit one row in the 720px column instead of clipping "A–Z" */}
          <SortPillLabel label={<span className="sr-only">Preferiti</span>} icon={Star} />
        </Link>
      </div>
    </>
  );
}
