/**
 * Why NPCs keep creatures (the user, 2026-12-04, replacing "pets"; see
 * docs/CREATURES.md): creatures work the same for everyone. NPCs keep any
 * number, carry their strongest 6 and board the rest at a kennel (see
 * kennelSimulation.ts). A strong creature protects their money, since every
 * fight is for money and the loser pays.
 *
 * - **Who buys:** anyone with spare savings, like a luxury purchase (the
 *   same "comfortable savings" rule, see luxurySimulation.ts), from their
 *   own town's breeder. Gang members are keener: a beast is muscle.
 * - **What:** the strongest creature they can comfortably afford (see
 *   `guardFor`), so never above level 10.
 * - **How many:** one with comfortable savings, another for every
 *   `savingsPerCreature` above that, but never more than they'd spend
 *   `boardBudgetPercent` of their savings a year boarding beyond the 6 they
 *   carry. No cap otherwise: the kennel's fee is the limit.
 * - **Scuffles:** now and then a creature gets into a fight in the street and
 *   is hurt, so its owner takes it to the vet, or it rests.
 * - Creatures don't wander off any more: fights, kennel fees and gangs keep
 *   them changing hands.
 */

import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { LUXURY_RULES } from './luxurySimulation';

export const CREATURE_OWNER_RULES = {
  /** Savings above the comfortable line (see luxurySimulation.ts) it takes to want each creature after the first. */
  savingsPerCreature: 500,
  /** The most of their savings, in percent, someone would spend in a year boarding creatures beyond the 6 they carry. */
  boardBudgetPercent: 5,
  /** How keen anyone is to buy a pet, as a multiple of the chance from their savings (2026-12-08: pets should be a real outlet for spare money). */
  keenness: 3,
  /** Gang members are this many times as keen again. */
  gangKeenness: 2,
  /** Each full 25 points of ambition (0 to 100) wants one more pet on top of what their savings allow. */
  ambitionPerExtraPet: 25,
  /** The chance, in percent, that someone's creature gets hurt in a scuffle on a given day. */
  scuffleChancePercent: 3,
} as const;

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
