/**
 * Farms and mines. A farm is a business in a farm building (a barn, door 'b' on the map), the bottom of the food chain:
 * since 2026-12-10 the chain engine runs it (see chainEngine.ts and FOOD_INDUSTRY in config/economy.ts), taking its
 * share of every coin spent on food in its county and employing a farm hand for every 10 meals a day.
 *
 * A mine (kind 'mine', see industrySimulation.ts) works its town's quarry with the rules here: each of a town's mines
 * works an equal share of the quarry, and digs as much a day as its miners can, into its store. (Mines and factories
 * move onto the chain engine later.)
 */

import { buildingById, buildingsIn, farmlandIn, quarryIn } from '../world/worldMap';
import { isFactoryId, isMineId, MINE_RULES } from './industrySimulation';
import { isDepotId } from './depotSimulation';
import { isWarehouseId } from './distributorSimulation';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff, Worker } from './workSimulation';
import { FARM_RULES, FOOD_MARKET_RULES } from '../config/economy';
export { FARM_RULES };

/** A mine's store holds this many days of its full output. */
const MINE_STORE_DAYS = 1;

/** How a farm takes on and lets go its truck drivers (see workSimulation.ts). */
export const FARM_DRIVER_STAFF: MovingStaff = {
  maxStaff: FARM_RULES.maxDrivers,
  daysBetweenChanges: FARM_RULES.daysBetweenChanges,
  idleToLetGo: FARM_RULES.idleHandsToLetGo,
  hireWhenShort: true,
};

/** Whether a worker works the fields (rather than driving the farm's truck). */
export const worksTheFields = (worker: Worker) => worker.duty !== 'driver';

/** A farm's hands: the workers in the fields. */
export function handsOf(farm: FoodMarketState): Worker[] {
  return farm.workers.filter(worksTheFields);
}

/** Whether a business id is a farm's: farms are always named "<town>-farm-<n>". */
export function isFarmId(marketId: string): boolean {
  return /-farm-\d+$/.test(marketId);
}

/** "farm", "warehouse", "depot" or "shop", for news about a business. */
export function businessWord(marketId: string): 'farm' | 'warehouse' | 'depot' | 'bank' | 'luxury store' | 'mine' | 'factory' | 'builder' | 'media company' | 'vet' | 'creature store' | 'breeder' | 'kennel' | 'fighting pit' | 'shop' {
  if (isFarmId(marketId)) return 'farm';
  if (isMineId(marketId)) return 'mine';
  if (isFactoryId(marketId)) return 'factory';
  if (isWarehouseId(marketId)) return 'warehouse';
  if (isDepotId(marketId)) return 'depot';
  // Businesses the player opens in a storefront are named "...-<kind>-player-<n>"; the "player-" is dropped here.
  const id = marketId.replace(/-player-(\d+)$/, '-$1');
  if (/-bank-\d+$/.test(id)) return 'bank';
  if (/-builder-\d+$/.test(id)) return 'builder';
  if (/-media-\d+$/.test(id)) return 'media company';
  if (/-vet-\d+$/.test(id)) return 'vet';
  if (/-creature-store-\d+$/.test(id)) return 'creature store';
  if (/-breeder-\d+$/.test(id)) return 'breeder';
  if (/-kennel-\d+$/.test(id)) return 'kennel';
  if (/-pit-\d+$/.test(id)) return 'fighting pit';
  return /-luxury-\d+$/.test(id) ? 'luxury store' : 'shop';
}

/** The farmland a farm works (or the quarry a mine works): an equal share of its town's. */
export function fieldsOf(buildingId: string): number {
  const { townId, kind } = buildingById(buildingId);
  const farms = buildingsIn(townId).filter((b) => b.kind === kind).length;
  const land = kind === 'mine' ? quarryIn(townId) : farmlandIn(townId);
  return farms === 0 ? 0 : Math.floor(land / farms);
}

/** What one person in a farm's fields (or a mine's quarry) works, in tiles, and brings in a day. */
const tilesPerHand = (farm: FoodMarketState) => (farm.kind === 'mine' ? MINE_RULES.tilesPerMiner : FARM_RULES.tilesPerHand);
const perHandPerDay = (farm: FoodMarketState) => (farm.kind === 'mine' ? MINE_RULES.unitsPerMinerPerDay : FARM_RULES.foodPerHandPerDay);

/** How many people a farm's fields have work for, the owner included (at least the owner). */
export function fieldHands(farm: FoodMarketState): number {
  return Math.max(FOOD_MARKET_RULES.minFieldHands, Math.floor(fieldsOf(farm.buildingId) / tilesPerHand(farm)));
}

/** Room for farm hands: everyone the fields have work for, besides the owner. */
export function farmHandRoom(farm: FoodMarketState): number {
  return Math.max(0, fieldHands(farm) - FOOD_MARKET_RULES.ownerHands);
}

/** What a farm grows in a day: the owner and hands working the fields, as far as the fields go. */
export function dailyHarvest(farm: FoodMarketState): number {
  if (farm.wrecked) return 0;
  return perHandPerDay(farm) * Math.min(handsOf(farm).length + FOOD_MARKET_RULES.ownerHands, fieldHands(farm));
}

/** The most food a farm's store holds. */
export function farmStore(farm: FoodMarketState): number {
  return MINE_STORE_DAYS * perHandPerDay(farm) * fieldHands(farm);
}

/**
 * A mine after a day's digging (2026-12-07): it digs a day's output into its store, whether or not anyone has ordered it yet.
 * Mines used to share the farm's order-driven harvest, so nothing ever came out of them, and no stone reached the brickworks.
 */
export function dig(mine: FoodMarketState): FoodMarketState {
  return { ...mine, stock: Math.min(farmStore(mine), mine.stock + dailyHarvest(mine)) };
}

/** A new farm. */
export function createFarm(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'farm'), stock: 0 };
}
