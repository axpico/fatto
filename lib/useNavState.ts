"use client";

import { usePathname, useRouter } from "next/navigation";
import { isNavActive } from "@/lib/navItems";
import { useMultiTap } from "@/lib/useMultiTap";

/** Shared by NavBar (mobile) and DesktopNav: active-item check + the hidden 6-tap home -> /ruota shortcut. */
export function useNavState() {
  const pathname = usePathname();
  const router = useRouter();
  const multiTapHome = useMultiTap(() => router.push("/ruota"));
  return { isActive: (href: string) => isNavActive(pathname, href), multiTapHome };
}
