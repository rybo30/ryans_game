/**
 * Farms: the start of the supply chain. A farm is a business in a farm
 * building (a barn, door 'b' on the map) that works its town's fields: each
 * of a town's farms works an equal share of its farmland. The owner works
 * the fields, and hires farm hands while there's land to work and money to
 * pay them, and while it's selling all it grows.
 *
 * Every day a farm harvests food into its store, as much as its hands can
 * grow (up to what the store holds). It sells to the shops of its county,
 * at the price they would pay a supplier: the shops' restocking money goes
 * to the farms, and on to the farm hands and owners, instead of out of the
 * world. Only food the county's farms can't supply comes from outside.
 *
 * A farm is a FoodMarketState of kind 'farm', so hiring, firing, wages,
 * gangs, buyouts and closing work as they do for shops.
 */

import { buildingById, buildingsIn, countyOf, farmlandIn } from '../world/worldMap';
import { createFoodMarket, supplierCost, type FoodMarketState } from './foodMarketSimulation';

export const FARM_RULES = {
  /** One person can work this many tiles of farmland. */
  tilesPerHand: 40,
  /** Food one person working the fields grows in a day. */
  foodPerHandPerDay: 20,
  /** A farm's store holds this many days of its full harvest. */
  storeDays: 3,
  /** Days to wait after taking on a hand before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** A farm with more than this many days of its harvest left unsold lets a hand go. */
  overstockedDays: 2,
} as const;

/** Whether a business id is a farm's: farms are always named "<town>-farm-<n>". */
export function isFarmId(marketId: string): boolean {
  return /-farm-\d+$/.test(marketId);
}

/** "farm" or "shop", for news about a business. */
export function businessWord(marketId: string): 'farm' | 'shop' {
  return isFarmId(marketId) ? 'farm' : 'shop';
}

/** The farmland a farm works: an equal share of its town's. */
export function fieldsOf(buildingId: string): number {
  const { townId } = buildingById(buildingId);
  const farms = buildingsIn(townId).filter((b) => b.kind === 'farm').length;
  return farms === 0 ? 0 : Math.floor(farmlandIn(townId) / farms);
}

/** How many people a farm's fields have work for, the owner included (at least the owner). */
export function fieldHands(farm: FoodMarketState): number {
  return Math.max(1, Math.floor(fieldsOf(farm.buildingId) / FARM_RULES.tilesPerHand));
}

/** Room for farm hands: everyone the fields have work for, besides the owner. */
export function farmHandRoom(farm: FoodMarketState): number {
  return Math.max(0, fieldHands(farm) - 1);
}

/** What a farm grows in a day: the owner and hands working the fields, as far as the fields go. */
export function dailyHarvest(farm: FoodMarketState): number {
  if (farm.wrecked) return 0;
  return FARM_RULES.foodPerHandPerDay * Math.min(farm.workers.length + 1, fieldHands(farm));
}

/** The most food a farm's store holds. */
export function farmStore(farm: FoodMarketState): number {
  return FARM_RULES.storeDays * FARM_RULES.foodPerHandPerDay * fieldHands(farm);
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
export function handTooMany(farm: FoodMarketState, day: number): boolean {
  if (farm.workers.length === 0 || !overstocked(farm)) return false;
  const lastHire = Math.max(...farm.workers.map((w) => w.hiredDay));
  return day - lastHire >= FARM_RULES.daysBetweenChanges;
}

/** A farm after a day's harvest. */
export function harvest(farm: FoodMarketState): FoodMarketState {
  return { ...farm, stock: Math.min(farmStore(farm), farm.stock + dailyHarvest(farm)) };
}

/** A new farm, with an empty store. */
export function createFarm(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'farm'), stock: 0 };
}

/**
 * A shop buys `units` of food for its shelves from the farms of its county
 * that have food in store (its own town's first, then the fullest), at the price it would pay a
 * supplier. Returns the farms after the sale, what each was paid (in whole
 * coins, adding up exactly to what that much food costs), and how much
 * food the farms couldn't supply.
 */
export function buyFromFarms(
  shop: FoodMarketState,
  units: number,
  farms: Readonly<Record<string, FoodMarketState>>,
): { farms: Record<string, FoodMarketState>; paid: Record<string, number>; short: number } {
  const town = buildingById(shop.buildingId).townId;
  const county = countyOf(town);
  const local = (f: FoodMarketState) => (buildingById(f.buildingId).townId === town ? 0 : 1);
  const sellers = Object.values(farms)
    .filter((f) => f.stock > 0 && !f.wrecked && countyOf(buildingById(f.buildingId).townId) === county)
    .sort((a, b) => local(a) - local(b) || b.stock - a.stock || a.id.localeCompare(b.id));
  const price = supplierCost(shop);
  const after = { ...farms };
  const paid: Record<string, number> = {};
  let bought = 0;
  let paidSoFar = 0;
  for (const farm of sellers) {
    if (bought >= units) break;
    const take = Math.min(farm.stock, units - bought);
    bought += take;
    // Pay as the running total comes to, so the farms' shares add up to the whole.
    const owed = Math.ceil(bought * price) - paidSoFar;
    paidSoFar += owed;
    paid[farm.id] = owed;
    after[farm.id] = { ...farm, stock: farm.stock - take };
  }
  return { farms: after, paid, short: units - bought };
}
