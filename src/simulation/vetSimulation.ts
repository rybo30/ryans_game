/**
 * Vets (the user, 2026-12-03; see docs/CREATURES.md):
 *
 * - **One in every town**, each a private business (kind 'vet', in a
 *   storefront) that anyone can open: an empty storefront in a town with no
 *   vet opens as one.
 * - **2 coins heals every creature you have, fully.** A vet heals as many as
 *   come in a day. It buys nothing in, so its only costs are rent and staff:
 *   it takes someone on when more come in than its hands see to
 *   (`customersPerHand` each), and lets them go when it's quiet.
 * - Anyone (not the player) with a hurt creature goes to a vet in their own
 *   town, if it has one, at the end of the day. The player goes from the
 *   creatures panel (C), only while standing in a town with a vet.
 * - **Without a vet**, a creature heals slowly on its own: `restHealPercent`
 *   of its health a day (at least 1), knocked out or not.
 */

import type { Creature } from '../creatures/creature';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';
import type { MovingStaff } from './workSimulation';

export const VET_RULES = {
  /** What a visit costs: every creature the customer has, healed fully. */
  fee: 2,
  /** Customers one pair of hands (the owner's, or a worker's) sees to in a day before the vet wants help. */
  customersPerHand: 10,
  /** The most people a vet takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many customers' worth of time went unused in a day. */
  idleToLetGo: 15,
  /** A creature heals this share of its full health a day on its own, in percent (at least 1 point). */
  restHealPercent: 10,
} as const;

/** How a vet staffs up and down: by how many came in, against what its hands see to. */
export const VET_STAFF: MovingStaff = {
  maxStaff: VET_RULES.maxStaff,
  daysBetweenChanges: VET_RULES.daysBetweenChanges,
  idleToLetGo: VET_RULES.idleToLetGo,
};

/** A new vet's practice. Its price is the fee for a visit. */
export function createVet(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'vet'), price: VET_RULES.fee, stock: 0 };
}

/** Customers a vet's people see to in a day before it wants help (it sees to everyone who comes regardless). */
export function vetHands(vet: FoodMarketState): number {
  return (vet.workers.length + 1) * VET_RULES.customersPerHand;
}

/** Whether a creature is hurt (or knocked out). */
export function isHurt(creature: Creature): boolean {
  return creature.health < creature.level;
}

/** Whether someone has a creature that needs a vet. */
export function needsVet(person: PersonState): boolean {
  return (person.creatures ?? []).some(isHurt);
}

/** Every creature back to full health. */
export function healedAll(creatures: readonly Creature[]): Creature[] {
  return creatures.map((c) => ({ ...c, health: c.level }));
}

/** A creature after a day's rest without a vet. */
export function rested(creature: Creature): Creature {
  if (!isHurt(creature)) return creature;
  const step = Math.max(1, Math.floor((creature.level * VET_RULES.restHealPercent) / 100));
  return { ...creature, health: Math.min(creature.level, creature.health + step) };
}
