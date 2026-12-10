/**
 * City-block depots: the food chain's link between the warehouses and the shops, in a depot building (door 'd' on the
 * map). Since 2026-12-10 the chain engine runs them (see chainEngine.ts and FOOD_INDUSTRY in config/economy.ts): a depot
 * takes its share of every coin spent at its town's shops and employs a hand for each cartload its share needs.
 */

import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';

/** Whether a business id is a depot's: they are always named "<town>-depot-<n>". */
export function isDepotId(marketId: string): boolean {
  return /-depot-\d+$/.test(marketId);
}

/** A new depot. */
export function createDepot(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'depot'), stock: 0 };
}
