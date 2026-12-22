import type { Venue } from "./providers/places";

/**
 * "Just pick for us": one place, chosen at random but weighted towards good,
 * open, close places, and indoor ones when it's raining. Pass `random` to
 * make it repeatable in tests.
 */
export function pickForUs(venues: Venue[], options: { raining?: boolean; random?: () => number } = {}): Venue | null {
  const { raining = false, random = Math.random } = options;
  const usable = venues.filter((v) => v.openNow !== false && (!raining || v.indoor));
  const pool = usable.length ? usable : venues.filter((v) => v.openNow !== false);
  if (!pool.length) return null;
  const weights = pool.map((v) => weight(v));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function weight(v: Venue): number {
  const rating = v.rating ?? 3.5;
  // Ratings from a handful of reviews count for less.
  const confidence = Math.min(1, (v.ratingCount ?? 10) / 50);
  const quality = Math.max(0.1, (rating - 3) * confidence + 0.3);
  const nearness = v.metres <= 400 ? 1 : v.metres <= 800 ? 0.7 : 0.4;
  return quality * quality * nearness;
}

/** Sort for the list: indoor first when raining, then open, then rating. */
export function sortVenues(venues: Venue[], raining: boolean): Venue[] {
  return [...venues].sort(
    (a, b) =>
      (raining ? Number(b.indoor) - Number(a.indoor) : 0) ||
      Number(b.openNow !== false) - Number(a.openNow !== false) ||
      (b.rating ?? 0) - (a.rating ?? 0) ||
      a.metres - b.metres,
  );
}
