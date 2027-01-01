/**
 * Why NPCs keep creatures (the user, 2026-12-04, replacing "pets"; see
 * docs/CREATURES.md): creatures work the same for everyone. NPCs keep any
 * number, carry their strongest 6 and board the rest at a kennel (see
 * kennelSimulation.ts). A strong creature protects their money, since every
 * fight is for money and the loser pays.
 *
 * - **Who buys:** anyone with spare savings, like a luxury purchase (the
 *   same "comfortable savings" rule, see luxurySimulation.ts), from their
 *   a creature store in their town or the nearest few. Gang members are keener: a beast is muscle.
 * - **What:** the strongest creature they can comfortably afford (see
 *   `guardFor`), of any level.
 * - **How many:** one with comfortable savings, another for every
 *   `savingsPerCreature` above that, but never more than they'd spend
 *   `boardBudgetPercent` of their savings a year boarding beyond the 6 they
 *   carry. No cap otherwise: the kennel's fee is the limit.
 * - **Who sells:** someone nearly broke may sell their best creature, from level 10 up (`sellBelowSavings`, the user, 2026-12-31).
 * - **Scuffles:** now and then a creature gets into a fight in the street and
 *   is hurt, so its owner takes it to the vet, or it rests.
 * - Creatures don't wander off any more: fights, kennel fees and gangs keep
 *   them changing hands.
 */

import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { LUXURY_RULES } from './luxurySimulation';

// (The CREATURE_OWNER_RULES settings are in config/economy.ts.)
import { CREATURE_OWNER_RULES } from '../config/economy';
export { CREATURE_OWNER_RULES };

/**
 * How many creatures someone with these savings wants to keep, with `fee`
 * the daily board at the nearest kennel they'd use (null: no kennel in
 * reach, so no more than they can carry).
 */
export function creaturesWanted(savings: number, fee: number | null, ambition = 0): number {
  const spare = savings - LUXURY_RULES.comfortableSavings;
  if (spare <= 0) return 0;
  const byWealth = 1 + Math.floor(spare / CREATURE_OWNER_RULES.savingsPerCreature) + Math.floor(ambition / CREATURE_OWNER_RULES.ambitionPerExtraPet);
  const boardable = fee === null || fee <= 0 ? 0 : Math.floor((savings * CREATURE_OWNER_RULES.boardBudgetPercent) / 100 / (fee * 365));
  return Math.min(byWealth, MAX_PARTY_SIZE + boardable);
}

/** A creature after a scuffle: it loses some of its health, perhaps all of it. */
export function scuffled(creature: Creature, roll: () => number): Creature {
  const hurt = 1 + Math.floor(roll() * creature.level);
  return { ...creature, health: Math.max(0, creature.health - hurt) };
}
