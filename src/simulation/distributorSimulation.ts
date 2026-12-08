/**
 * Regional distributors and truck drivers: the middle of the supply chain.
 * A distributor is a business in a warehouse (door 'w' on the map, one or
 * two in every suburb) that buys food from its county's farms and trucks it
 * to the shops that have no farm of their own to buy from, such as the
 * city's.
 *
 * Its trucks need drivers: the owner runs the business and hires them, a
 * first one as soon as there's food to deliver, more when there's more to
 * haul than they can manage. The farms bring the food in, each in its own
 * truck with its own drivers. Every driver covers `roadPerDriverPerDay` tiles of road a
 * day, and every run is a round trip, so far-off farms and shops use up more
 * of a driver's day than near ones. A truck carries `truckLoad` items, and a
 * run to a town can carry several shops' orders at once.
 *
 * The warehouse pays the farms the farm-gate price (`farmGatePercent` of its
 * own base price) and sells to shops at the price they have always paid a
 * supplier (see FOOD_MARKET_RULES.supplierCostPercent): the difference pays
 * for its rent, its drivers and its owner.
 *
 * A shop buys from the farms in its own town first (at the supplier price,
 * with no middleman), then from the county's warehouses, nearest first.
 * Only what neither can supply comes from outside the world.
 *
 * A distributor is a FoodMarketState of kind 'distributor', so hiring,
 * firing, wages, gangs, buyouts and closing work as they do for shops.
 */

import { buildingById, countyOf, gateOf } from '../world/worldMap';
import { createFoodMarket, dailyRent, type FoodMarketState } from './foodMarketSimulation';
import type { SupplyChain } from './supplyChain';
import type { MovingStaff, Worker, Workload } from './workSimulation';
import { DISTRIBUTOR_RULES } from '../config/economy';
import { dailyHarvest } from './farmSimulation';
export { DISTRIBUTOR_RULES };

/** Whether a business id is a warehouse's: they are always named "<town>-warehouse-<n>". */
export function isWarehouseId(marketId: string): boolean {
  return /-warehouse-\d+$/.test(marketId);
}

/** A new distributor, with an empty store. */
export function createDistributor(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'distributor'), stock: 0 };
}

/** What a warehouse pays a farm for one item. */
export function farmGatePrice(warehouse: FoodMarketState): number {
  return (warehouse.basePrice * DISTRIBUTOR_RULES.farmGatePercent) / 100;
}

/** The most food a warehouse holds. */
export function warehouseStore(): number {
  return DISTRIBUTOR_RULES.storeLoads * DISTRIBUTOR_RULES.truckLoad;
}

/** Cash a warehouse owner keeps in the till: enough to fill the store from the farms, and a couple of days' rent. */
export function warehouseReserve(warehouse: FoodMarketState): number {
  return Math.ceil(warehouseStore() * farmGatePrice(warehouse)) + 2 * dailyRent(warehouse);
}

/** A business's truck drivers: a farm's, mine's or factory's drivers, or everyone working for a warehouse. */
export function driversOf(business: FoodMarketState): Worker[] {
  const someDrive = business.kind === 'farm' || business.kind === 'mine' || business.kind === 'factory';
  return someDrive ? business.workers.filter((w) => w.duty === 'driver') : business.workers;
}

/**
 * How much road a warehouse's or farm's trucks can cover in a day: every driver's, and a warehouse's owner drives too
 * (2026-12-07: a warehouse can run with its owner alone, and hires a driver when its trucks are short). A wrecked one sends none out.
 */
export function roadPerDay(business: FoodMarketState): number {
  const owner = business.kind === 'distributor' ? 1 : 0;
  return business.wrecked ? 0 : (driversOf(business).length + owner) * DISTRIBUTOR_RULES.roadPerDriverPerDay;
}

const runLengths = new Map<string, number>();

/** A run between two towns and back, in tiles of road: along the roads from gate to gate, or a short run inside one town. */
export function runLength(fromTown: string, toTown: string): number {
  if (fromTown === toTown) return DISTRIBUTOR_RULES.localRunTiles;
  const key = fromTown < toTown ? `${fromTown}|${toTown}` : `${toTown}|${fromTown}`;
  let length = runLengths.get(key);
  if (length === undefined) {
    const a = gateOf(fromTown);
    const b = gateOf(toTown);
    // The roads run along the board's grid, so the way between two gates is about their distance across plus down.
    length = 2 * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));
    runLengths.set(key, length);
  }
  return length;
}

/** The town a business is in. */
export const townOf = (business: FoodMarketState) => buildingById(business.buildingId).townId;

/** A warehouse's trucks over one day: road left to cover, and room left on the runs already setting out. */
export interface TruckDay {
  roadLeft: number;
  /** Room left on today's runs, by where they go ("to:<town>"). */
  roomOnRuns: Record<string, number>;
  /** Whether it had food or work it couldn't get to today for want of drivers. */
  shortOfDrivers: boolean;
}

/** A warehouse's or farm's trucks at the start of the day. */
export function startTruckDay(business: FoodMarketState): TruckDay {
  return { roadLeft: roadPerDay(business), roomOnRuns: {}, shortOfDrivers: false };
}

/**
 * Loads up to `units` items onto runs to (or from) `town`: first onto runs
 * already going there, then onto new runs, as far as the road left allows.
 * Returns how many items it carries, and the trucks' day after.
 */
export function haul(trucks: TruckDay, run: string, length: number, units: number): { carried: number; trucks: TruckDay } {
  let roadLeft = trucks.roadLeft;
  let room = trucks.roomOnRuns[run] ?? 0;
  let carried = Math.min(room, units);
  room -= carried;
  while (carried < units && roadLeft >= length) {
    roadLeft -= length;
    const take = Math.min(DISTRIBUTOR_RULES.truckLoad, units - carried);
    carried += take;
    room = DISTRIBUTOR_RULES.truckLoad - take;
  }
  return {
    carried,
    trucks: {
      roadLeft,
      roomOnRuns: { ...trucks.roomOnRuns, [run]: room },
      shortOfDrivers: trucks.shortOfDrivers || carried < units,
    },
  };
}

/**
 * Pays sellers out of one total, as the running total comes to: after each
 * seller, what's been paid is the whole coins owed for everything bought so
 * far, so the shares add up exactly to what it all cost.
 */
export function payer(pricePerItem: number) {
  let bought = 0;
  let paidSoFar = 0;
  return (items: number): number => {
    bought += items;
    const owed = Math.ceil(bought * pricePerItem) - paidSoFar;
    paidSoFar += owed;
    return owed;
  };
}

/**
 * A warehouse fills its store from the farms of its county (nearest first,
 * then the fullest), as far as it has the money for and the farms' trucks
 * have the road to bring it, paying
 * the farm-gate price. When the till runs short, the owner dips into their
 * savings (`ownerBank`; settling up afterwards takes it from them). Returns
 * the supply chain after, what each farm was paid, and what the warehouse
 * spent.
 */
/**
 * Spreads an order for `units` over suppliers in the order given (nearest first), each taking up to its room. Returns how
 * many each is asked for. Orders go out whether or not the supplier has stock, so a supplier can start making food for them.
 */
export function spreadOrder(suppliers: readonly FoodMarketState[], units: number, roomOf: (supplier: FoodMarketState) => number): Record<string, number> {
  const asks: Record<string, number> = {};
  let left = units;
  for (const supplier of suppliers) {
    if (left <= 0) break;
    const ask = Math.min(left, roomOf(supplier));
    if (ask <= 0) continue;
    asks[supplier.id] = ask;
    left -= ask;
  }
  return asks;
}

/** The same markets, with each one's order book increased by what was asked of it. */
export function addRequests<T extends FoodMarketState>(markets: Record<string, T>, asks: Record<string, number>): Record<string, T> {
  const out = { ...markets };
  for (const [id, n] of Object.entries(asks)) out[id] = { ...out[id], requested: (out[id].requested ?? 0) + n };
  return out;
}

export function collectFromFarms(
  warehouseId: string,
  chain: SupplyChain,
  ownerBank = 0,
): { chain: SupplyChain; paid: Record<string, number>; spent: number } {
  const warehouse = chain.warehouses[warehouseId];
  const town = townOf(warehouse);
  const county = countyOf(town);
  const price = farmGatePrice(warehouse);
  // It buys only what its depots have ordered, as far as its store has room and its till can pay.
  const wanted = warehouse.wrecked ? 0 : Math.min(Math.max(0, (warehouse.requested ?? 0) - warehouse.stock), warehouseStore() - warehouse.stock);
  const affordable = Math.max(0, Math.floor((warehouse.cash + Math.max(0, ownerBank) - dailyRent(warehouse)) / price));
  let left = Math.min(wanted, affordable);
  const farms = { ...chain.farms };
  const trucks = { ...chain.trucks };
  const paid: Record<string, number> = {};
  const pay = payer(price);
  let bought = 0;
  let spent = 0;

  const nearest = Object.values(farms)
    .filter((f) => f.stock > 0 && !f.wrecked && countyOf(townOf(f)) === county)
    .map((f) => ({ f, length: runLength(town, townOf(f)) }))
    .sort((a, b) => a.length - b.length || b.f.stock - a.f.stock || a.f.id.localeCompare(b.f.id));
  for (const { f, length } of nearest) {
    if (left === 0) break;
    // The farm's own truck brings it in.
    const hauled = haul(trucks[f.id] ?? startTruckDay(f), `to:${town}`, length, Math.min(f.stock, left));
    trucks[f.id] = hauled.trucks;
    if (hauled.carried === 0) continue;
    left -= hauled.carried;
    bought += hauled.carried;
    const coins = pay(hauled.carried);
    paid[f.id] = coins;
    spent += coins;
    farms[f.id] = { ...f, stock: f.stock - hauled.carried };
  }
  // What the warehouse could not get from its own farm-side stock is still ordered from every farm of the county, nearest first, so they grow it.
  const inCounty = Object.values(chain.farms)
    .filter((f) => !f.wrecked && countyOf(townOf(f)) === county)
    .map((f) => ({ f, length: runLength(town, townOf(f)) }))
    .sort((a, b) => a.length - b.length || a.f.id.localeCompare(b.f.id));
  const asks = spreadOrder(inCounty.map((o) => o.f), wanted, dailyHarvest);
  const after = { ...warehouse, stock: warehouse.stock + bought, cash: warehouse.cash - spent, requested: 0 };
  return {
    chain: { ...chain, farms: addRequests(farms, asks), warehouses: { ...chain.warehouses, [warehouseId]: after }, trucks },
    paid,
    spent,
  };
}

/** How a warehouse staffs up and down (see workSimulation.ts). */
export const WAREHOUSE_STAFF: MovingStaff = {
  maxStaff: DISTRIBUTOR_RULES.maxDrivers,
  daysBetweenChanges: DISTRIBUTOR_RULES.daysBetweenChanges,
  idleToLetGo: DISTRIBUTOR_RULES.idleDriversToLetGo,
  hireWhenShort: true,
};

/** How a warehouse's trucks got on today, for taking on or letting go a driver: drivers' days of road left unused. */
export function truckWorkload(trucks: TruckDay): Workload {
  return { short: trucks.shortOfDrivers, idle: Math.floor(trucks.roadLeft / DISTRIBUTOR_RULES.roadPerDriverPerDay) };
}
