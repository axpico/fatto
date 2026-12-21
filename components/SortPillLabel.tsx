"use client";

import type { ReactNode } from "react";
import { useLinkStatus } from "next/link";
import { Spinner } from "@/components/ui/Spinner";
import { Icon, type IconComponent } from "@/components/ui/Icon";

// Deve stare dentro il <Link>: useLinkStatus legge lo stato di navigazione del Link antenato più vicino.
export function SortPillLabel({ label, icon }: { label: ReactNode; icon?: IconComponent }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span className="inline-flex items-center gap-1.5">
      <Spinner className="h-3.5 w-3.5" /> {label}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5">
      {icon && <Icon icon={icon} size="sm" />} {label}
    </span>
  );
}
