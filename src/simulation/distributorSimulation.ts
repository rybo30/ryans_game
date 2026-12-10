/**
 * Warehouses (distributors): the middle of the food chain, in a warehouse building (door 'w' on the map). Since
 * 2026-12-10 the chain engine runs them (see chainEngine.ts and FOOD_INDUSTRY in config/economy.ts): a warehouse takes
 * its share of every coin spent on food in its county and employs a driver for each load its share of the food needs.
 */

import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';

/** Whether a business id is a warehouse's: they are always named "<town>-warehouse-<n>". */
export function isWarehouseId(marketId: string): boolean {
  return /-warehouse-\d+$/.test(marketId);
}

/** A new distributor. */
export function createDistributor(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'distributor'), stock: 0 };
}
