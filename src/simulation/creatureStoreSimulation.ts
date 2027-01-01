/**
 * Creature stores (the user, 2026-12-04; see docs/CREATURES.md):
 *
 * - **One in every town**, each a private business (kind 'creatureStore', in
 *   a storefront) that anyone can open: an empty storefront in a town with
 *   none opens as one, after a vet.
 * - It sells the 4 creature foods, medicine and revives (see
 *   creatures/items.ts) at fixed prices, as many as anyone wants.
 * - **Competition** (the user, 2026-12-31): while a town's stores all earn
 *   very well, another may open there, and the town's stores share its
 *   customers out evenly (`storeFor`).
 * - **No supplier**: like a vet, its only costs are rent and staff. It takes
 *   someone on when more come in than its hands see to, and lets them go
 *   when it's quiet.
 */

import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

// (The CREATURE_STORE_RULES settings are in config/economy.ts.)
import { CREATURE_STORE_RULES } from '../config/economy';
export { CREATURE_STORE_RULES };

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

/** The store someone shops at, of those open in their town (always the same one, until one opens or closes); null if there are none. */
export function storeFor(personId: string, storeIds: readonly string[]): string | null {
  if (storeIds.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < personId.length; i++) hash = (hash * 31 + personId.charCodeAt(i)) >>> 0;
  return storeIds[hash % storeIds.length];
}

/** Customers a store's people see to in a day before it wants help. */
export function storeHands(store: FoodMarketState): number {
  return (store.workers.length + 1) * CREATURE_STORE_RULES.customersPerHand;
}
