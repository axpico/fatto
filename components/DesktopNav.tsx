"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Icon } from "@/components/ui/Icon";
import { NAV_ITEMS } from "@/lib/navItems";
import { useNavState } from "@/lib/useNavState";

export function DesktopNav() {
  const { isActive, multiTapHome } = useNavState();

  return (
    <nav aria-label="Navigazione desktop" className="hidden items-center gap-1 md:flex">
      {NAV_ITEMS.map(({ href, label, icon: NavIcon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors ${
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
            {...(href === "/" && multiTapHome)}
          >
            {active && (
              <motion.span
                layoutId="desktop-nav-bar"
                className="absolute inset-x-3 -bottom-px h-[3px] bg-hour-mark"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
            <Icon icon={NavIcon} size="sm" className="relative" />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
