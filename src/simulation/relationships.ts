/**
 * Relationships (Phase F, step 4; the user's design, 2026-12-06): every pair
 * of people who have dealt with each other has a score from -100 (hate) to
 * +100 (love). Scores come from how they treat each other and never fade.
 * The player sees a 0–10 Love Scale for each NPC.
 *
 * Storage: only pairs that have dealt with each other are kept, one whole
 * number each, keyed by the two ids in sorted order. A pair back at 0 is
 * removed, so an untouched pair takes no space.
 *
 * This module is the store and the five interactions. What the scores change
 * (prices, sales, votes, hiring, robbery) is wired in separately.
 */

import type { WorldEvent } from './world';
import { WORK_RULES } from './workSimulation';

export const RELATIONSHIP_RULES = {
  min: -100,
  max: 100,
  /** A worker who is let go by their employer (fired, or fired by a new owner). */
  fired: -20,
  /** A worker cut to a lower wage. */
  payCut: -10,
  /** Each day a worker is paid at least the living cost, they like the employer a little more. */
  fairWagePerDay: 1,
  /** How each threat act sours the victim on the one who did it. */
  threat: {
    robbed: -30,
    extorted: -20,
    'demanded-job': -15,
    'demanded-cut': -15,
    'forced-sale': -25,
    wrecked: -25,
  } as Record<string, number>,
} as const;

/** How far relationships move prices: townsfolk who love a shop's owner pay up to this much less, and those who hate it pay this much more. */
export const PRICE_RULES = { maxShiftPercent: 10 } as const;

/** Pair key: the two ids, sorted, joined with a bar (ids never contain one). */
export type Relationships = Record<string, number>;

export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** The score between two people (0 if they have never dealt with each other). */
export function scoreBetween(relationships: Relationships, a: string, b: string): number {
  return relationships[pairKey(a, b)] ?? 0;
}

/** The player's Love Scale for someone: 0 (hate) to 10 (love), from the score. */
export function loveScale(score: number): number {
  const clamped = Math.max(RELATIONSHIP_RULES.min, Math.min(RELATIONSHIP_RULES.max, score));
  return Math.round((clamped - RELATIONSHIP_RULES.min) / 20);
}

export interface PairChange {
  a: string;
  b: string;
  delta: number;
}

/** Applies many changes at once (one copy of the store, not one per change), keeping scores in range and removing pairs back at 0. */
export function applyChanges(relationships: Relationships, changes: readonly PairChange[]): Relationships {
  const next: Relationships = { ...relationships };
  for (const { a, b, delta } of changes) {
    if (a === b || delta === 0) continue;
    const key = pairKey(a, b);
    const score = Math.max(RELATIONSHIP_RULES.min, Math.min(RELATIONSHIP_RULES.max, (next[key] ?? 0) + delta));
    if (score === 0) delete next[key];
    else next[key] = score;
  }
  return next;
}

/** Adds a change to one pair. */
export function changePair(relationships: Relationships, a: string, b: string, delta: number): Relationships {
  return applyChanges(relationships, [{ a, b, delta }]);
}

/** The change one event makes to a pair of people, or null if it makes none. */
export function interactionOf(event: WorldEvent): { a: string; b: string; delta: number } | null {
  if (event.type === 'job' && event.ownerId) {
    if (event.change === 'fired' || event.change === 'fired-by-new-owner') {
      return { a: event.workerId, b: event.ownerId, delta: RELATIONSHIP_RULES.fired };
    }
    if (event.change === 'pay-cut') return { a: event.workerId, b: event.ownerId, delta: RELATIONSHIP_RULES.payCut };
  }
  if (event.type === 'threat') {
    const delta = RELATIONSHIP_RULES.threat[event.act];
    if (delta !== undefined) return { a: event.ownerId, b: event.byId, delta };
  }
  return null;
}

/** Applies the day's interactions (from events) to the relationships. */
export function applyInteractions(relationships: Relationships, events: readonly WorldEvent[]): Relationships {
  const changes = events.map(interactionOf).filter((c): c is PairChange => c !== null);
  return applyChanges(relationships, changes);
}

/** Each worker paid at least the living cost likes their employer a little more, every day. */
export function applyFairWages(
  relationships: Relationships,
  markets: Readonly<Record<string, { ownerId: string; workers: readonly { personId: string; wage: number }[] }>>,
): Relationships {
  const changes: PairChange[] = [];
  for (const market of Object.values(markets)) {
    for (const worker of market.workers) {
      if (worker.wage >= WORK_RULES.livingCost) changes.push({ a: worker.personId, b: market.ownerId, delta: RELATIONSHIP_RULES.fairWagePerDay });
    }
  }
  return applyChanges(relationships, changes);
}

/**
 * How the townsfolk of a town feel about a shop's owner, from -100 to +100: the average score over those
 * who have dealt with the owner. Strangers don't count, so a town that doesn't know the owner pays the posted price.
 */
export function goodwillOf(relationships: Relationships, ownerId: string, townsfolk: readonly string[]): number {
  let total = 0;
  let known = 0;
  for (const id of townsfolk) {
    const score = relationships[pairKey(id, ownerId)];
    if (score !== undefined && id !== ownerId) {
      total += score;
      known++;
    }
  }
  return known === 0 ? 0 : total / known;
}

/**
 * The price townsfolk pay a shop, moved by the goodwill (see PRICE_RULES): love gives up to 10% off, hate up to 10% more.
 * Rounded up, so money moves within the economy rather than leaving fractions of a coin. (So a small discount can round back to the full price.)
 */
export function priceForTownsfolk(price: number, goodwill: number): number {
  const clamped = Math.max(RELATIONSHIP_RULES.min, Math.min(RELATIONSHIP_RULES.max, goodwill));
  // (The percentage is worked out before dividing, so exact amounts stay exact rather than picking up a rounding error.)
  const percent = 100 - (PRICE_RULES.maxShiftPercent * clamped) / RELATIONSHIP_RULES.max;
  return Math.max(1, Math.ceil((price * percent) / 100));
}

/** Drops pairs with someone no longer in the world (killed, or gone from town), so the store doesn't keep their names. */
export function pruneGone(relationships: Relationships, isAlive: (id: string) => boolean): Relationships {
  const kept: Relationships = {};
  for (const key of Object.keys(relationships)) {
    const [a, b] = key.split('|');
    if (isAlive(a) && isAlive(b)) kept[key] = relationships[key];
  }
  return kept;
}
