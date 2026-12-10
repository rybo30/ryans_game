/**
 * The supply chain over one day: the farms (farmSimulation.ts), the
 * suburbs' warehouses and their trucks (distributorSimulation.ts), and the
 * city's depots and their hands (depotSimulation.ts), and how a shop buys
 * its stock from them.
 */

import { countyOf } from '../world/worldMap';
import { nearestDepot, startCartDay, type CartDay } from './depotSimulation';
import { haul, payer, runLength, startTruckDay, townOf, type TruckDay } from './distributorSimulation';
import { supplierCost, type FoodMarketState } from './foodMarketSimulation';

/** Everything buying food changes: the farms, warehouses and depots after it, the trucks (warehouses' and farms', by business id) and the depots' hands. */
export interface SupplyChain {
  farms: Record<string, FoodMarketState>;
  warehouses: Record<string, FoodMarketState>;
  trucks: Record<string, TruckDay>;
  depots: Record<string, FoodMarketState>;
  carts: Record<string, CartDay>;
}

// (Which links may open where: see openingRules.ts, 2026-12-10.)

/** An empty supply chain, to fill in. */
export function emptySupplyChain(): SupplyChain {
  return { farms: {}, warehouses: {}, trucks: {}, depots: {}, carts: {} };
}

/**
 * A shop buys `units` items for its shelves at the price it would pay a
 * supplier: from the farms of its own town (fullest first), then from the
 * depot nearest it (as far as its hands can cart), then from the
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
  const depots = { ...chain.depots };
  const carts = { ...chain.carts };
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

  const depot = left > 0 ? nearestDepot(shop, depots) : null;
  // The shop's order goes to its nearest depot, which orders from the warehouses to cover it.
  if (depot && depot.stock > 0 && !depot.wrecked) {
    const cart = carts[depot.id] ?? startCartDay(depot);
    const take = Math.min(depot.stock, left, cart.left);
    carts[depot.id] = { left: cart.left - take, short: cart.short || take < Math.min(depot.stock, left) };
    if (take > 0) {
      left -= take;
      paid[depot.id] = pay(take);
      depots[depot.id] = { ...depots[depot.id], stock: depots[depot.id].stock - take };
    }
  }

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
    paid[w.id] = pay(hauled.carried);
    warehouses[w.id] = { ...warehouses[w.id], stock: warehouses[w.id].stock - hauled.carried };
  }
  return { chain: { farms, warehouses, trucks, depots, carts }, paid, short: left };
}
