const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The word that names an ingredient: its first word longer than 3 letters ("olio extravergine" -> "olio"). */
function headNoun(name: string): string | null {
  return fold(name).split(/[^\p{L}]+/u).find((w) => w.length > 3) ?? null;
}

/**
 * Ingredients a step's text mentions, matched on the head noun's stem so "patate" also matches
 * "patata"/"patatine". shortcut: plain stem match, no NLP; swap for a synonym list if misses annoy.
 */
export function ingredientsInStep<T extends { name: string }>(instruction: string, ingredients: T[]): T[] {
  const words = fold(instruction).split(/[^\p{L}]+/u);
  return ingredients.filter((ing) => {
    const noun = headNoun(ing.name);
    if (!noun) return false;
    const stem = noun.slice(0, Math.max(4, noun.length - 1));
    return words.some((w) => w.startsWith(stem));
  });
}
