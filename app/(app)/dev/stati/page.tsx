import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureSwatches, SWATCH_NAMES, swatchFile } from "@/lib/devSwatches";
import { StatesGallery } from "./StatesGallery";

export const metadata = { title: "Stati UI", robots: { index: false } };

// Hidden UI catalog: every element in every state, for visual checks across hour slots and themes.
// Admin only, not linked anywhere.
export default async function StatesPage() {
  const user = await requireUser();
  if (!user.isAdmin) notFound();
  await ensureSwatches();
  // one real recipe, if any, so data-loading views (Tabella) show their loaded state too
  const real = await prisma.recipe.findFirst({
    select: { id: true, servingsBase: true, ingredients: { select: { id: true, name: true, quantity: true, unit: true, optional: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <StatesGallery
      swatches={SWATCH_NAMES.map((name) => ({ name, file: swatchFile(name) }))}
      realRecipe={real && { ...real, ingredients: real.ingredients.map((i) => ({ ...i, quantity: i.quantity == null ? null : Number(i.quantity) })) }}
    />
  );
}
