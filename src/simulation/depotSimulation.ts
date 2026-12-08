/**
 * City-block depots: the end of the supply chain's road. A depot is a small
 * business in a depot building (door 'd' on the map, one on every city
 * block with shops) that takes in the warehouses' trucks and supplies the
 * shops around it.
 *
 * The depot buys from the county's warehouses (nearest first) at
 * `buyPercent` of its own base price, and the warehouse's trucks bring the
 * food along with any other deliveries to the city. The depot's owner and
 * hands then cart it to the nearby shops, who pay what they have always
 * paid a supplier. Each of them handles `itemsPerHandPerDay` items a day:
 * a depot that can't get to every order takes on a hand, and one whose
 * hands stand about lets one go.
 *
 * A shop buys from the depot nearest to it in its own town. When that
 * depot is empty or swamped, the warehouses deliver to the shop directly,
 * so a city is never left hungry because one depot failed.
 *
 * A depot is a FoodMarketState of kind 'depot', so hiring, firing, wages,
 * gangs, buyouts and closing work as they do for shops.
 */

import { buildingById, countyOf } from '../world/worldMap';
import { addRequests, haul, payer, runLength, spreadOrder, startTruckDay, townOf, warehouseStore } from './distributorSimulation';
import { createFoodMarket, dailyRent, type FoodMarketState } from './foodMarketSimulation';
import type { SupplyChain } from './supplyChain';
import type { MovingStaff, Workload } from './workSimulation';
import { DEPOT_RULES } from '../config/economy';
export { DEPOT_RULES };

/** How a depot staffs up and down (see workSimulation.ts). */
export const DEPOT_STAFF: MovingStaff = {
  maxStaff: DEPOT_RULES.maxHands,
  daysBetweenChanges: DEPOT_RULES.daysBetweenChanges,
  idleToLetGo: DEPOT_RULES.idleHandsToLetGo,
  hireWhenShort: true,
};

/** Whether a business id is a depot's: they are always named "<town>-depot-<n>". */
export function isDepotId(marketId: string): boolean {
  return /-depot-\d+$/.test(marketId);
}

/** A new depot, with an empty store. */
export function createDepot(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'depot'), stock: 0 };
}

/** What a depot pays a warehouse for one item. */
export function depotBuyPrice(depot: FoodMarketState): number {
  return (depot.basePrice * DEPOT_RULES.buyPercent) / 100;
}

/** Cash a depot owner keeps in the till: enough to fill the store, and a couple of days' rent. */
export function depotReserve(depot: FoodMarketState): number {
  return Math.ceil(DEPOT_RULES.store * depotBuyPrice(depot)) + 2 * dailyRent(depot);
}

/** How many items a depot's people can cart to the shops in a day. A wrecked depot carts none. */
export function cartingPerDay(depot: FoodMarketState): number {
  return depot.wrecked ? 0 : (depot.workers.length + 1) * DEPOT_RULES.itemsPerHandPerDay;
}

/** A depot's people over one day: how much more they can cart, and whether they had more to cart than they could. */
export interface CartDay {
  left: number;
  short: boolean;
}

/** A depot's people at the start of the day. */
export function startCartDay(depot: FoodMarketState): CartDay {
  return { left: cartingPerDay(depot), short: false };
}

/** How a depot's day went, for taking on or letting go a hand. */
export function cartWorkload(cart: CartDay, stockLeft = 0): Workload {
  // Short also when food is still in store after the day's carting: the hands couldn't move it all (2026-12-07).
  return { short: cart.short || stockLeft > 0, idle: Math.floor(cart.left / DEPOT_RULES.itemsPerHandPerDay) };
}

/** The depot nearest a shop, by door, in the shop's own town; null if its town has none. */
export function nearestDepot(shop: FoodMarketState, depots: Readonly<Record<string, FoodMarketState>>): FoodMarketState | null {
  const door = buildingById(shop.buildingId).door;
  const town = townOf(shop);
  let best: FoodMarketState | null = null;
  let bestDistance = Infinity;
  for (const depot of Object.values(depots)) {
    if (townOf(depot) !== town) continue;
    const at = buildingById(depot.buildingId).door;
    const distance = Math.abs(at.x - door.x) + Math.abs(at.y - door.y);
    if (distance < bestDistance || (distance === bestDistance && best !== null && depot.id < best.id)) {
      best = depot;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * A depot fills its store from the county's warehouses (nearest first), as
 * far as it has the money for and their trucks have the road for, paying
 * its buying price. When the till runs short, the owner dips into their
 * savings (`ownerBank`). Returns the supply chain after, what each
 * warehouse was paid, and what the depot spent.
 */
export function restockDepot(
  depotId: string,
  chain: SupplyChain,
  ownerBank = 0,
): { chain: SupplyChain; paid: Record<string, number>; spent: number } {
  const depot = chain.depots[depotId];
  const town = townOf(depot);
  const county = countyOf(town);
  const price = depotBuyPrice(depot);
  const affordable = Math.max(0, Math.floor((depot.cash + Math.max(0, ownerBank) - dailyRent(depot)) / price));
  // It buys only what its shops have asked for, as far as its store has room and its till can pay.
  const wanted = depot.wrecked ? 0 : Math.min(Math.max(0, (depot.requested ?? 0) - depot.stock), DEPOT_RULES.store - depot.stock);
  let left = Math.min(wanted, affordable);
  const warehouses = { ...chain.warehouses };
  const trucks = { ...chain.trucks };
  const paid: Record<string, number> = {};
  const pay = payer(price);
  let bought = 0;
  let spent = 0;

  const inCounty = Object.values(warehouses)
    .filter((w) => !w.wrecked && countyOf(townOf(w)) === county)
    .map((w) => ({ w, length: runLength(townOf(w), town) }))
    .sort((a, b) => a.length - b.length || a.w.id.localeCompare(b.w.id));
  for (const { w, length } of inCounty) {
    if (left === 0) break;
    if (w.stock <= 0) continue;
    const hauled = haul(trucks[w.id] ?? startTruckDay(w), `to:${town}`, length, Math.min(w.stock, left));
    trucks[w.id] = hauled.trucks;
    if (hauled.carried === 0) continue;
    left -= hauled.carried;
    bought += hauled.carried;
    const coins = pay(hauled.carried);
    paid[w.id] = coins;
    spent += coins;
    warehouses[w.id] = { ...warehouses[w.id], stock: warehouses[w.id].stock - hauled.carried };
  }
  // The order goes to the county's warehouses nearest first, whether or not they have stock yet.
  const asks = spreadOrder(inCounty.map((o) => o.w), wanted, () => warehouseStore());
  const after = { ...depot, stock: depot.stock + bought, cash: depot.cash - spent, requested: 0 };
  return { chain: { ...chain, warehouses: addRequests(warehouses, asks), trucks, depots: { ...chain.depots, [depotId]: after } }, paid, spent };
}
