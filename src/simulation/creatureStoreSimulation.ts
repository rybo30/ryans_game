/**
 * Creature stores (the user, 2026-12-04; see docs/CREATURES.md):
 *
 * - **One in every town**, each a private business (kind 'creatureStore', in
 *   a storefront) that anyone can open: an empty storefront in a town with
 *   none opens as one, after a vet.
 * - It sells the 4 creature foods, medicine and revives (see
 *   creatures/items.ts) at fixed prices, as many as anyone wants.
 * - **No supplier**: like a vet, its only costs are rent and staff. It takes
 *   someone on when more come in than its hands see to, and lets them go
 *   when it's quiet.
 * - For now only the player buys: NPCs have no creatures until catchers
 *   (step 4), so stores, like vets, mostly carry their rent until then.
 */

import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

export const CREATURE_STORE_RULES = {
  /** Customers one pair of hands sees to in a day before the store wants help. */
  customersPerHand: 15,
  /** The most people a store takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many customers' worth of time went unused in a day. */
  idleToLetGo: 20,
} as const;

/** How a creature store staffs up and down. */
export const CREATURE_STORE_STAFF: MovingStaff = {
  maxStaff: CREATURE_STORE_RULES.maxStaff,
  daysBetweenChanges: CREATURE_STORE_RULES.daysBetweenChanges,
  idleToLetGo: CREATURE_STORE_RULES.idleToLetGo,
};

/** A new creature store. It keeps no stock: everything's always on the shelf. */
export function createCreatureStore(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'creatureStore'), stock: 0 };
}

/** Customers a store's people see to in a day before it wants help. */
export function storeHands(store: FoodMarketState): number {
  return (store.workers.length + 1) * CREATURE_STORE_RULES.customersPerHand;
}
