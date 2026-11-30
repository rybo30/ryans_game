/**
 * A small seeded random-number generator (mulberry32). The same seed always
 * produces the same sequence, so simulation runs can be reproduced in tests
 * and continue identically after a save and reload.
 *
 * The seed is a plain number so it can be stored in the world state.
 */
export class SeededRandom {
  constructor(private state: number) {
    this.state = state >>> 0;
  }

  /** The current seed. Saving this and starting a new generator from it continues the sequence. */
  get seed(): number {
    return this.state;
  }

  /** A number from 0 (inclusive) to 1 (exclusive), like Math.random(). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** A random seed for a brand new world. */
export function newSeed(): number {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

/**
 * Picks one item, where each item's chance is its weight divided by the
 * total. Items with a weight of 0 are never picked. Returns null if every
 * weight is 0.
 */
export function pickWeighted<T>(items: readonly { item: T; weight: number }[], random: () => number): T | null {
  const total = items.reduce((sum, { weight }) => sum + Math.max(0, weight), 0);
  if (total <= 0) return null;
  let roll = random() * total;
  for (const { item, weight } of items) {
    if (weight <= 0) continue;
    roll -= weight;
    if (roll < 0) return item;
  }
  // Floating-point leftovers: fall back to the last pickable item.
  return [...items].reverse().find(({ weight }) => weight > 0)!.item;
}

/**
 * Picks one option by its score, where each option's chance is its score
 * divided by the total. Options are considered in the order the scores
 * object lists them. Returns null if every score is 0.
 */
export function pickByScore<T extends string>(scores: Record<T, number>, random: () => number): T | null {
  return pickWeighted(
    (Object.keys(scores) as T[]).map((item) => ({ item, weight: scores[item] })),
    random,
  );
}
