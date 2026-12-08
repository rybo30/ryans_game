/**
 * Shop guards and gang muscle (creatures step 5; the user, 2026-12-03 and
 * 2026-12-04; see docs/CREATURES.md):
 *
 * - **A guard per shop:** any business can keep one guard creature, the
 *   strongest the owner can comfortably afford (`guardFor`), bought for it
 *   at the breeder in its town and kept at the shop
 *   (`FoodMarketState.guard`), apart from the owner's pets. An owner whose
 *   business a gang is squeezing buys one as soon as they can; others now
 *   and then, by the luxury rule. Never for the player's businesses yet.
 * - **Fight for the demand, and the loser pays** (the user, 2026-12-04):
 *   when a gang comes to collect from a shop with a guard on its feet, the
 *   strongest beast the collectors brought fights it before any money
 *   changes hands.
 *   - The guard wins: the gang pays the owner its demand (from the gang's
 *     bank, as far as it goes) and leaves.
 *   - The gang wins: it steals the guard, and the owner pays the demand,
 *     no refusing (as far as their savings and till go). The member whose beast won keeps the guard if they
 *     have fewer than `CREATURE_OWNER_RULES.maxPets` creatures; otherwise they fence
 *     it to the breeder in town (at the usual 75%), or, if it has no room
 *     or money, it runs off.
 *   - The collectors brought no beast fit to fight: they're turned away.
 * - Guards heal with their owner's other creatures at the vet, or rest.
 * - If the business closes, its guard goes home with the owner.
 */

import type { Creature } from '../creatures/creature';
import { strength } from '../creatures/fight';
import { saleList } from './breederSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';

export const GUARD_RULES = {
  /** An owner being squeezed buys a guard when their savings are at least this many times its price. */
  affordTimes: 2,
  /** An owner nobody is squeezing buys one by the luxury rule, this many times as keen (in percent). */
  unthreatenedKeennessPercent: 10,
} as const;

/** The beast the collectors set on a guard: the strongest on its feet that either of them brought. Null if none. */
export function gangBeast(collectorIds: readonly string[], people: Readonly<Record<string, PersonState>>): { memberId: string; index: number; creature: Creature } | null {
  let best: { memberId: string; index: number; creature: Creature } | null = null;
  for (const memberId of [...collectorIds].sort()) {
    const member = people[memberId];
    if (!member) continue;
    (member.creatures ?? []).forEach((creature, index) => {
      if (creature.health <= 0) return;
      if (!best || strength(creature) > strength(best.creature)) best = { memberId, index, creature };
    });
  }
  return best;
}

/**
 * The guard an owner with these savings picks at a breeder: the strongest for
 * sale (up to level 10) whose price is at most 1/`affordTimes` of their
 * savings. Null if they can't afford any.
 */
export function guardFor(breeder: FoodMarketState, savings: number): { index: number; creature: Creature; price: number } | null {
  const affordable = saleList(breeder).filter((s) => s.price * GUARD_RULES.affordTimes <= savings);
  if (affordable.length === 0) return null;
  return affordable.reduce((best, s) => (strength(s.creature) > strength(best.creature) ? s : best));
}

/** Whether a business's guard can fight: it has one, and it's on its feet. */
export function guardReady(guard: Creature | undefined): guard is Creature {
  return guard !== undefined && guard.health > 0;
}
