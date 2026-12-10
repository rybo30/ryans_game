/**
 * Farms: the start of the supply chain. A farm is a business in a farm
 * building (a barn, door 'b' on the map) that works its town's fields: each
 * of a town's farms works an equal share of its farmland. The owner works
 * the fields, and hires farm hands while there's land to work and money to
 * pay them, and while it's selling all it grows.
 *
 * Every day a farm harvests food into its store, as much as its hands can
 * grow (up to what the store holds). Its truck drivers take what the
 * warehouses buy to them (see distributorSimulation.ts). It sells to the shops of its county,
 * at the price they would pay a supplier: the shops' restocking money goes
 * to the farms, and on to the farm hands and owners, instead of out of the
 * world. A shop buys from the farms of its own town directly, and from the
 * rest of the county through the warehouses (see distributorSimulation.ts).
 *
 * A farm is a FoodMarketState of kind 'farm', so hiring, firing, wages,
 * gangs, buyouts and closing work as they do for shops.
 *
 * A mine (kind 'mine', see industrySimulation.ts) works its town's quarry
 * just as a farm works its fields, so these rules cover it too, with the
 * mine's own numbers: what one person works, and what they bring in a day.
 */

import { buildingById, buildingsIn, farmlandIn, quarryIn } from '../world/worldMap';
import { isFactoryId, isMineId, MINE_RULES } from './industrySimulation';
import { isDepotId } from './depotSimulation';
import { isWarehouseId } from './distributorSimulation';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { wageToOffer, type MovingStaff, type Worker } from './workSimulation';
import { FARM_RULES, FOOD_MARKET_RULES } from '../config/economy';
export { FARM_RULES };

/** How a farm takes on and lets go its truck drivers (see workSimulation.ts). */
export const FARM_DRIVER_STAFF: MovingStaff = {
  maxStaff: FARM_RULES.maxDrivers,
  daysBetweenChanges: FARM_RULES.daysBetweenChanges,
  idleToLetGo: FARM_RULES.idleHandsToLetGo,
  hireWhenShort: true,
};

/**
 * Whether a farm hand pays for itself: the food a hand makes in a day, sold at the farm gate price,
 * must cover the wage the farm would offer. `gatePrice` is what the warehouse pays per food.
 */
export function farmHandPays(farm: FoodMarketState, gatePrice: number): boolean {
  return FARM_RULES.foodPerHandPerDay * gatePrice >= wageToOffer(farm);
}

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
  return FARM_RULES.storeDays * perHandPerDay(farm) * fieldHands(farm);
}

/**
 * Whether a farm is selling what it grows: after the day's sales, less
 * than a day's harvest is left in store. Only then is it worth taking on
 * another hand.
 */
export function sellingOut(farm: FoodMarketState): boolean {
  return farm.stock < dailyHarvest(farm);
}

/**
 * Whether a farm has more in store than it's selling: over
 * `overstockedDays` of its harvest left after the day's sales. It grows
 * more than it sells, so it has a hand too many.
 */
export function overstocked(farm: FoodMarketState): boolean {
  return farm.stock > FARM_RULES.overstockedDays * dailyHarvest(farm);
}

/** Whether a farm has too many hands: it's overstocked, and its last hire has had time to settle in. */
export function handTooMany(_farm: FoodMarketState, _day: number): boolean {
  // (2026-12-07, the rebuilt chain's rule) Unsold food stays in the farm's store as a buffer for the depots and shops;
  // a farm no longer lets its hands go for being overstocked.
  return false;
}

/**
 * A mine after a day's digging (2026-12-07): it digs a day's output into its store, whether or not anyone has ordered it yet.
 * Mines used to share the farm's order-driven harvest, so nothing ever came out of them, and no stone reached the brickworks.
 */
export function dig(mine: FoodMarketState): FoodMarketState {
  return { ...mine, stock: Math.min(farmStore(mine), mine.stock + dailyHarvest(mine)) };
}

/**
 * A farm after a day's harvest. It grows a full day's harvest into its store (2026-12-09: no orders; the store is kept full).
 */
export function harvest(farm: FoodMarketState): FoodMarketState {
  const grown = dailyHarvest(farm);
  return { ...farm, stock: Math.min(farmStore(farm), farm.stock + grown) };
}

/** A new farm, with an empty store. */
export function createFarm(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'farm'), stock: 0 };
}
