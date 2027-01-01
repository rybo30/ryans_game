/**
 * Shop guards and gang muscle (creatures step 5; the user, 2026-12-03 and
 * 2026-12-04; see docs/CREATURES.md):
 *
 * - **A guard per shop:** any business can keep one guard creature, the
 *   strongest the owner can comfortably afford (`guardFor`), bought for it
 *   at the creature store in its town and kept at the shop
 *   (`FoodMarketState.guard`), apart from the owner's pets. An owner whose
 *   business a gang is squeezing buys one as soon as they can; The player posts their own creatures (see stolenGuards.ts).
 * - **Fight for the demand, and the loser pays** (the user, 2026-12-04):
 *   when a gang comes to collect from a shop with a guard on its feet, the
 *   strongest beast the collectors brought fights it before any money
 *   changes hands.
 *   - The guard wins: the gang pays the owner its demand (from the gang's
 *     bank, as far as it goes) and leaves.
 *   - The gang wins: it steals the guard, and the owner pays the demand,
 *     no refusing (as far as their savings and till go). The member whose beast won keeps the guard if they
 *     have fewer than `CREATURE_OWNER_RULES.maxPets` creatures; otherwise they fence
 *     it to the creature store in town (at the usual 75%), or, if it has no room
 *     or money, it runs off.
 *   - The collectors brought no beast fit to fight: they're turned away.
 * - Guards heal with their owner's other creatures at the vet, or rest.
 * - If the business closes, its guard goes home with the owner.
 */

import type { Creature } from '../creatures/creature';
import { CREATURES } from '../creatures/creatures';
import { EXPERIENCE_RULES } from '../creatures/experience';
import { strength } from '../creatures/fight';
import { saleList, type CreatureStock, type ForSale } from './creatureStoreSimulation';
import type { PersonState } from './people';

// (The guard settings are in config/economy.ts, as GUARD_RULES.)
import { GUARD_RULES } from '../config/economy';
export { GUARD_RULES };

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
 * The creature someone with these savings picks at a creature store, for themselves or as a guard: the strongest for
 * sale (but never one of their own, on display) whose price is at most 1/`affordTimes` of their
 * savings. Null if they can't afford any.
 */
export function guardFor(store: CreatureStock, savings: number, buyerId?: string): ForSale | null {
  const affordable = saleList(store).filter((s) => (s.sellerId === undefined || s.sellerId !== buyerId) && s.price * GUARD_RULES.affordTimes <= savings);
  if (affordable.length === 0) return null;
  return affordable.reduce((best, s) => (strength(s.creature) > strength(best.creature) ? s : best));
}

/** Whether a business's guard can fight: it has one, and it's on its feet. */
export function guardReady(guard: Creature | undefined): guard is Creature {
  return guard !== undefined && guard.health > 0;
}

/** What a gang with a grudge hires to get past a guard of the player's: any kind of creature, near the guard's own level. */
export function hiredMuscle(guard: Creature, random: () => number): Creature {
  const species = CREATURES[Math.floor(random() * CREATURES.length)];
  const [least, most] = GUARD_RULES.musclePercent;
  const level = Math.min(EXPERIENCE_RULES.maxLevel, Math.max(1, Math.round((guard.level * (least + random() * (most - least))) / 100)));
  return { speciesId: species.id, level, attack: level, health: level };
}
