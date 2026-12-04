/**
 * Pets (the user, 2026-12-04; see docs/CREATURES.md): why ordinary NPCs buy
 * creatures, until shop guards (step 5) give them another reason.
 *
 * - **Who buys:** anyone with spare savings, like a luxury purchase (the
 *   same "comfortable savings" rule, see luxurySimulation.ts), from their
 *   own town's breeder. Gang members are keener: a beast is muscle.
 * - **What:** the cheapest creature the breeder has for sale, so never above
 *   level 10.
 * - **At most one each** for now. Catchers' creatures are their stock, not
 *   pets.
 * - **Scuffles:** now and then a pet gets into a fight in the street and is
 *   hurt, so its owner takes it to the vet (2 coins), or it rests.
 */

import type { Creature } from '../creatures/creature';
import type { FoodMarketState } from './foodMarketSimulation';
import { saleList } from './breederSimulation';

export const PET_RULES = {
  /** The most creatures an NPC keeps as pets, for now. */
  maxPets: 1,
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
