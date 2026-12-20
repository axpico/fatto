"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Icon } from "@/components/ui/Icon";
import { NAV_ITEMS } from "@/lib/navItems";
import { useNavState } from "@/lib/useNavState";

// `activeHref` pins the active item instead of reading the route (the /dev/stati catalog shows each one).
export function NavBar({ activeHref }: { activeHref?: string | null } = {}) {
  const { isActive: isRouteActive, multiTapHome } = useNavState();
  const isActive = (href: string) => (activeHref === undefined ? isRouteActive(href) : href === activeHref);

  return (
    <nav
      aria-label="Navigazione principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex justify-around">
        {NAV_ITEMS.map((tab) => {
          const active = isActive(tab.href);
          const NavIcon = tab.icon;
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 py-2 text-xs font-semibold transition-colors ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
                {...(tab.href === "/" && multiTapHome)}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-bar"
                    className="absolute inset-x-0 top-0 h-[3px] bg-hour-mark"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <Icon icon={NavIcon} size="md" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
