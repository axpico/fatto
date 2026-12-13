/** Fields the deck scoring reads; RecipeCardData and the Home candidates both satisfy it. */
export type ScorableRecipe = {
  tags: { id: string }[];
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
};

export type TimeBucket = "quick" | "medium" | "long";

export function timeBucket(recipe: ScorableRecipe): TimeBucket {
  const total = (recipe.prepTimeMinutes ?? 0) + (recipe.cookTimeMinutes ?? 0);
  if (total <= 20) return "quick";
  if (total <= 45) return "medium";
  return "long";
}

// ponytail: pesi solo in-sessione (azzerati a ogni nuovo giro), niente modello di preferenze
// persistito — se un giorno serve "impara nel tempo", questa è la mappa da spostare su DB
export function score(recipe: ScorableRecipe, tagWeight: Map<string, number>, timeWeight: Map<TimeBucket, number>) {
  const tagScores = recipe.tags.length > 0 ? recipe.tags.map((t) => tagWeight.get(t.id) ?? 1) : [1];
  const avgTag = tagScores.reduce((a, b) => a + b, 0) / tagScores.length;
  return avgTag * (timeWeight.get(timeBucket(recipe)) ?? 1);
}

export function pickNext<T extends ScorableRecipe>(pool: T[], tagWeight: Map<string, number>, timeWeight: Map<TimeBucket, number>) {
  if (pool.length === 0) return null;
  const scored = pool.map((r) => ({ r, s: score(r, tagWeight, timeWeight) }));
  const total = scored.reduce((sum, x) => sum + x.s, 0);
  let roll = Math.random() * total;
  for (const { r, s } of scored) {
    roll -= s;
    if (roll <= 0) return r;
  }
  return scored[scored.length - 1].r;
}

export function decay(recipe: ScorableRecipe, tagWeight: Map<string, number>, timeWeight: Map<TimeBucket, number>) {
  for (const tag of recipe.tags) {
    tagWeight.set(tag.id, Math.max(0.05, (tagWeight.get(tag.id) ?? 1) * 0.5));
  }
  const bucket = timeBucket(recipe);
  timeWeight.set(bucket, Math.max(0.05, (timeWeight.get(bucket) ?? 1) * 0.5));
}
