/**
 * Pets (the user, 2026-12-04; see docs/CREATURES.md): why ordinary NPCs buy
 * creatures, until shop guards (step 5) give them another reason.
 *
 * - **Who buys:** anyone with spare savings, like a luxury purchase (the
 *   same "comfortable savings" rule, see luxurySimulation.ts), from their
 *   own town's breeder. Gang members are keener: a beast is muscle.
 * - **What:** the cheapest creature the breeder has for sale, so never above
 *   level 10.
 * - **The rich collect more** (the user, 2026-12-04): one pet with
 *   comfortable savings, and another for every `savingsPerExtraPet` above
 *   that, up to `maxPets`. Catchers' creatures are their stock, not pets.
 * - **Pets wander off** (the user, 2026-12-04): about once a year a pet
 *   slips its lead and goes back to the wild. Not dead, just gone, so its
 *   owner may buy another. (Only NPCs' pets: never the player's party.)
 * - **Scuffles:** now and then a pet gets into a fight in the street and is
 *   hurt, so its owner takes it to the vet (2 coins), or it rests.
 */

import type { Creature } from '../creatures/creature';
import type { FoodMarketState } from './foodMarketSimulation';
import { saleList } from './breederSimulation';
import { LUXURY_RULES } from './luxurySimulation';

/** How many pets someone with these savings wants: none below comfortable savings, then one, and more as they get richer. */
export function petsWanted(savings: number): number {
  const spare = savings - LUXURY_RULES.comfortableSavings;
  if (spare <= 0) return 0;
  return Math.min(PET_RULES.maxPets, 1 + Math.floor(spare / PET_RULES.savingsPerExtraPet));
}

export const PET_RULES = {
  /** The most creatures an NPC keeps as pets. */
  maxPets: 3,
  /** Savings above the comfortable line (see luxurySimulation.ts) it takes to want each pet after the first. */
  savingsPerExtraPet: 500,
  /** The chance, in tenths of a percent, that a pet wanders off back to the wild on a given day (3 is about once a year). */
  wanderOffChancePerMille: 3,
  /** Gang members are this many times as likely to buy one. */
  gangKeenness: 2,
  /** The chance, in percent, that a pet gets hurt in a scuffle on a given day. */
  scuffleChancePercent: 3,
} as const;

/** The creature a buyer picks from a breeder's pens: the cheapest for sale (the first, if several cost the same). Null if none is. */
export function petFor(breeder: FoodMarketState): { index: number; creature: Creature; price: number } | null {
  const sale = saleList(breeder);
  if (sale.length === 0) return null;
  return sale.reduce((best, s) => (s.price < best.price ? s : best));
}

/** A pet after a scuffle: it loses some of its health, perhaps all of it. */
export function scuffled(creature: Creature, roll: () => number): Creature {
  const hurt = 1 + Math.floor(roll() * creature.level);
  return { ...creature, health: Math.max(0, creature.health - hurt) };
}
