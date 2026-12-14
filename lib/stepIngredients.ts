const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const LINKS = new Set(["di", "d", "del", "della", "dello", "dei", "degli", "delle"]);

/** The words that name an ingredient: its first word longer than 3 letters ("olio extravergine" ->
 * "olio"), plus the one after "di"/"d'"/"del"… ("petto di pollo" -> "pollo", "spicchio d'aglio" -> "aglio"). */
function nouns(name: string): string[] {
  const words = fold(name).split(/[^\p{L}]+/u);
  const head = words.find((w) => w.length > 3);
  const after = words.filter((w, i) => i > 0 && LINKS.has(words[i - 1]) && w.length > 3);
  return [...new Set(head ? [head, ...after] : after)];
}

/**
 * Ingredients a step's text mentions, matched on the head noun's stem so "patate" also matches
 * "patata"/"patatine". shortcut: plain stem match, no NLP; swap for a synonym list if misses annoy.
 */
export function ingredientsInStep<T extends { name: string }>(instruction: string, ingredients: T[]): T[] {
  const words = fold(instruction).split(/[^\p{L}]+/u);
  return ingredients.filter((ing) =>
    nouns(ing.name).some((noun) => {
      const stem = noun.slice(0, Math.max(4, noun.length - 1));
      return words.some((w) => w.startsWith(stem));
    }),
  );
}
