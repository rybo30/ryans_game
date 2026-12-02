/**
 * Regional distributors and truck drivers: the middle of the supply chain.
 * A distributor is a business in a warehouse (door 'w' on the map, one or
 * two in every suburb) that buys food from its county's farms and trucks it
 * to the shops that have no farm of their own to buy from, such as the
 * city's.
 *
 * The owner drives, and hires truck drivers when there's more to haul than
 * they can manage. Every driver covers `roadPerDriverPerDay` tiles of road a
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
import { createFoodMarket, dailyRent, supplierCost, type FoodMarketState } from './foodMarketSimulation';
import { wantsToHire } from './workSimulation';

export const DISTRIBUTOR_RULES = {
  /** What a warehouse pays a farm per item: 15% of its base price (shops pay it 25% of theirs). */
  farmGatePercent: 15,
  /** Tiles of road one driver (the owner included) covers in a day. */
  roadPerDriverPerDay: 800,
  /** Items one truck carries on one run. */
  truckLoad: 100,
  /** A run that stays in the warehouse's own town, there and back, in tiles. */
  localRunTiles: 20,
  /** A warehouse holds this many truckloads. */
  storeLoads: 4,
  /** The most drivers a warehouse takes on, besides the owner. */
  maxDrivers: 6,
  /** Days to wait after taking on a driver before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** A warehouse whose trucks left this many drivers' days of road unused lets one go. */
  idleDriversToLetGo: 2,
} as const;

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

/** How much road a warehouse's trucks can cover in a day: the owner's and every driver's. A wrecked warehouse sends none out. */
export function roadPerDay(warehouse: FoodMarketState): number {
  return warehouse.wrecked ? 0 : (warehouse.workers.length + 1) * DISTRIBUTOR_RULES.roadPerDriverPerDay;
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

const townOf = (business: FoodMarketState) => buildingById(business.buildingId).townId;

/** A warehouse's trucks over one day: road left to cover, and room left on the runs already setting out. */
export interface TruckDay {
  roadLeft: number;
  /** Room left on today's runs, by where they go: "to:<town>" for deliveries, "from:<town>" for pickups. */
  roomOnRuns: Record<string, number>;
  /** Whether it had food or work it couldn't get to today for want of drivers. */
  shortOfDrivers: boolean;
}

/** A warehouse's trucks at the start of the day. */
export function startTruckDay(warehouse: FoodMarketState): TruckDay {
  return { roadLeft: roadPerDay(warehouse), roomOnRuns: {}, shortOfDrivers: false };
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
function payer(pricePerItem: number) {
  let bought = 0;
  let paidSoFar = 0;
  return (items: number): number => {
    bought += items;
    const owed = Math.ceil(bought * pricePerItem) - paidSoFar;
    paidSoFar += owed;
    return owed;
  };
}

/** Everything a shop's or warehouse's buying changes: the farms and warehouses after it, their trucks, and who was paid what. */
export interface SupplyChain {
  farms: Record<string, FoodMarketState>;
  warehouses: Record<string, FoodMarketState>;
  trucks: Record<string, TruckDay>;
}

/**
 * A shop buys `units` items for its shelves at the price it would pay a
 * supplier: from the farms of its own town (fullest first), then from the
 * warehouses of its county with food in store and road left to deliver it
 * (nearest first). Returns the supply chain after, what each seller was
 * paid (in whole coins, adding up to what that much food costs), and how
 * many items nobody could supply.
 */
export function buyStock(
  shop: FoodMarketState,
  units: number,
  chain: SupplyChain,
): { chain: SupplyChain; paid: Record<string, number>; short: number } {
  const town = townOf(shop);
  const county = countyOf(town);
  const farms = { ...chain.farms };
  const warehouses = { ...chain.warehouses };
  const trucks = { ...chain.trucks };
  const paid: Record<string, number> = {};
  const pay = payer(supplierCost(shop));
  let left = units;

  const localFarms = Object.values(farms)
    .filter((f) => f.stock > 0 && !f.wrecked && townOf(f) === town)
    .sort((a, b) => b.stock - a.stock || a.id.localeCompare(b.id));
  for (const farm of localFarms) {
    if (left === 0) break;
    const take = Math.min(farm.stock, left);
    left -= take;
    paid[farm.id] = pay(take);
    farms[farm.id] = { ...farm, stock: farm.stock - take };
  }

  const nearest = Object.values(warehouses)
    .filter((w) => w.stock > 0 && !w.wrecked && countyOf(townOf(w)) === county)
    .map((w) => ({ w, length: runLength(townOf(w), town) }))
    .sort((a, b) => a.length - b.length || a.w.id.localeCompare(b.w.id));
  for (const { w, length } of nearest) {
    if (left === 0) break;
    const hauled = haul(trucks[w.id] ?? startTruckDay(w), `to:${town}`, length, Math.min(w.stock, left));
    trucks[w.id] = hauled.trucks;
    if (hauled.carried === 0) continue;
    left -= hauled.carried;
    paid[w.id] = pay(hauled.carried);
    warehouses[w.id] = { ...w, stock: w.stock - hauled.carried };
  }
  return { chain: { farms, warehouses, trucks }, paid, short: left };
}

/**
 * A warehouse fills its store from the farms of its county (nearest first,
 * then the fullest), as far as it has the road and the money for, paying
 * the farm-gate price. When the till runs short, the owner dips into their
 * savings (`ownerBank`; settling up afterwards takes it from them). Returns
 * the supply chain after, what each farm was paid, and what the warehouse
 * spent.
 */
export function collectFromFarms(
  warehouseId: string,
  chain: SupplyChain,
  ownerBank = 0,
): { chain: SupplyChain; paid: Record<string, number>; spent: number } {
  const warehouse = chain.warehouses[warehouseId];
  const town = townOf(warehouse);
  const county = countyOf(town);
  const price = farmGatePrice(warehouse);
  const room = warehouseStore() - warehouse.stock;
  const affordable = Math.max(0, Math.floor((warehouse.cash + Math.max(0, ownerBank) - dailyRent(warehouse)) / price));
  let left = warehouse.wrecked ? 0 : Math.min(room, affordable);
  const farms = { ...chain.farms };
  let trucks = chain.trucks[warehouseId] ?? startTruckDay(warehouse);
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
    const hauled = haul(trucks, `from:${townOf(f)}`, length, Math.min(f.stock, left));
    trucks = hauled.trucks;
    if (hauled.carried === 0) continue;
    left -= hauled.carried;
    bought += hauled.carried;
    const coins = pay(hauled.carried);
    paid[f.id] = coins;
    spent += coins;
    farms[f.id] = { ...f, stock: f.stock - hauled.carried };
  }
  const after = { ...warehouse, stock: warehouse.stock + bought, cash: warehouse.cash - spent };
  return {
    chain: { farms, warehouses: { ...chain.warehouses, [warehouseId]: after }, trucks: { ...chain.trucks, [warehouseId]: trucks } },
    paid,
    spent,
  };
}

/** How many drivers' days of road a warehouse's trucks left unused today. */
export function idleDrivers(trucks: TruckDay): number {
  return Math.floor(trucks.roadLeft / DISTRIBUTOR_RULES.roadPerDriverPerDay);
}

/** Whether a warehouse wants another driver: it couldn't get to everything today, and it's doing well enough to pay one. */
export function wantsDriver(warehouse: FoodMarketState, trucks: TruckDay, day: number): boolean {
  return trucks.shortOfDrivers && wantsToHire(warehouse, day, DISTRIBUTOR_RULES.maxDrivers, DISTRIBUTOR_RULES.daysBetweenChanges);
}

/** Whether a warehouse has a driver too many: its trucks left plenty of road unused, and its last hire has had time to settle in. */
export function driverTooMany(warehouse: FoodMarketState, trucks: TruckDay, day: number): boolean {
  if (warehouse.workers.length === 0 || trucks.shortOfDrivers || idleDrivers(trucks) < DISTRIBUTOR_RULES.idleDriversToLetGo) return false;
  const lastHire = Math.max(...warehouse.workers.map((w) => w.hiredDay));
  return day - lastHire >= DISTRIBUTOR_RULES.daysBetweenChanges;
}
