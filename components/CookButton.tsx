"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Pentola } from "@/components/icons";
import { buttonClasses } from "@/components/ui/Button";
import { useSavedCookStep } from "@/lib/useCookSession";

export function CookButton({ recipeId }: { recipeId: string }) {
  const savedStep = useSavedCookStep(recipeId);
  return (
    <Link href={`/recipes/${recipeId}/cook`} className={buttonClasses("primary", "md")}>
      <Icon icon={Pentola} size="sm" />
      {savedStep !== null && savedStep > 0 ? `Riprendi (passaggio ${savedStep + 1})` : "Cucina"}
    </Link>
  );
}
