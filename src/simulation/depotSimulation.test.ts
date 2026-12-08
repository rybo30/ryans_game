import { describe, expect, it } from 'vitest';
import { buildingById, buildingsIn, countyOf, TOWNS } from '../world/worldMap';
import { middlemanPrice } from './businessSimulation';
import {
  cartingPerDay,
  cartWorkload,
  createDepot,
  DEPOT_RULES,
  DEPOT_STAFF,
  depotBuyPrice,
  isDepotId,
  nearestDepot,
  restockDepot,
  startCartDay,
} from './depotSimulation';
import { createDistributor, runLength, startTruckDay } from './distributorSimulation';
import { createFoodMarket, restockCost } from './foodMarketSimulation';
import { buyStock, emptySupplyChain, type SupplyChain } from './supplyChain';
import { helpTooMany, hire, wantsHelp, WORK_RULES } from './workSimulation';
import { createWorldState, describeWorldEvent, endDay } from './world';

const CITY = Object.values(TOWNS).find((t) => t.type === 'urban' && countyOf(t.id) === countyOf('crestview'))!.id;
const DEPOTS = buildingsIn(CITY).filter((b) => b.kind === 'depot');
const SHOPS = buildingsIn(CITY).filter((b) => b.kind === 'storefront');
const CREST_WAREHOUSE = buildingsIn('crestview').find((b) => b.kind === 'warehouse')!.id;

const depot = (n: number, stock: number, cash = 500) => ({ ...createDepot(`d${n}`, `keeper${n}`, 10, DEPOTS[n].id), stock, cash });
/** A warehouse with two hired drivers. */
const warehouse = (stock: number) => hire(hire({ ...createDistributor('crest-wh', 'trucker', 9, CREST_WAREHOUSE), stock, cash: 500 }, 'driver-1', WORK_RULES.minimumWage, 0), 'driver-2', WORK_RULES.minimumWage, 0);
const distance = (a: string, b: string) => {
  const p = buildingById(a).door;
  const q = buildingById(b).door;
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
};
/** A city shop, and the depot nearest it. */
const shopBuilding = SHOPS[0].id;
const nearestIndex = DEPOTS.map((d, i) => ({ i, far: distance(d.id, shopBuilding) })).sort((a, b) => a.far - b.far)[0].i;

const chainOf = (depots: ReturnType<typeof depot>[], stock = 300): SupplyChain => {
  const w = warehouse(stock);
  return {
    ...emptySupplyChain(),
    warehouses: { [w.id]: w },
    trucks: { [w.id]: startTruckDay(w) },
    depots: Object.fromEntries(depots.map((d) => [d.id, d])),
    carts: Object.fromEntries(depots.map((d) => [d.id, startCartDay(d)])),
  };
};

describe('depots on the city blocks', () => {
  it('the city has a depot on its blocks, and only the city', () => {
    expect(DEPOTS.length).toBeGreaterThan(0);
    for (const town of Object.values(TOWNS)) {
      if (town.type !== 'urban') expect(buildingsIn(town.id).filter((b) => b.kind === 'depot')).toEqual([]);
    }
  });

  it('a shop is supplied by the depot nearest its door, in its own town', () => {
    const shop = createFoodMarket('city', 'grocer', 12, shopBuilding);
    const all = DEPOTS.map((_, n) => depot(n, 0));
    expect(nearestDepot(shop, Object.fromEntries(all.map((d) => [d.id, d])))!.id).toBe(`d${nearestIndex}`);
    expect(nearestDepot(createFoodMarket('marta', 'marta', WORK_RULES.minimumWage, 'tin-street/building-26-8'), Object.fromEntries(all.map((d) => [d.id, d])))).toBeNull();
  });

  it('warehouses and depots pay the cheapest price in their town, so they always buy for less than a shop pays them', () => {
    expect(middlemanPrice(TOWNS[CITY].profile.basePrice)).toBe(TOWNS[CITY].profile.basePrice[0]);
    const d = createDepot('d', 'k', middlemanPrice(TOWNS[CITY].profile.basePrice), DEPOTS[0].id);
    const cheapestShop = createFoodMarket('s', 'o', TOWNS[CITY].profile.basePrice[0], shopBuilding);
    expect(depotBuyPrice(d)).toBeLessThan(restockCost(cheapestShop, 100) / 100);
  });
});

describe('shops buying from their depot', () => {
  it('buys from the nearest depot first, as far as its hands can cart, then straight from a warehouse', () => {
    const shop = createFoodMarket('city', 'grocer', 12, shopBuilding);
    const near = depot(nearestIndex, 100);
    const bought = buyStock(shop, 30, chainOf([near]));
    expect(bought.chain.depots[near.id].stock).toBe(70);
    expect(bought.chain.carts[near.id].left).toBe(DEPOT_RULES.itemsPerHandPerDay - 30);
    expect(bought.paid[near.id]).toBe(restockCost(shop, 30));
    expect(bought.chain.warehouses['crest-wh'].stock).toBe(300); // The warehouse wasn't needed.

    // A depot whose hands are busy sends what it can, and the warehouse trucks the rest.
    const busy = { ...chainOf([near]), carts: { [near.id]: { left: 10, short: false } } };
    const rushed = buyStock(shop, 30, busy);
    expect(rushed.chain.depots[near.id].stock).toBe(90);
    expect(rushed.chain.carts[near.id].short).toBe(true);
    expect(rushed.chain.warehouses['crest-wh'].stock).toBe(280);
    expect(rushed.paid[near.id] + rushed.paid['crest-wh']).toBe(restockCost(shop, 30));
  });

  it('an empty or wrecked depot leaves the shop to the warehouses', () => {
    const shop = createFoodMarket('city', 'grocer', 12, shopBuilding);
    for (const near of [depot(nearestIndex, 0), { ...depot(nearestIndex, 100), wrecked: true }]) {
      const bought = buyStock(shop, 20, chainOf([near]));
      expect(bought.chain.depots[near.id].stock).toBe(near.stock);
      expect(bought.chain.warehouses['crest-wh'].stock).toBe(280);
    }
  });
});

describe('depots buying from the warehouses', () => {
  it("fills its store from the nearest warehouse at its buying price, riding on the warehouse's runs to the city", () => {
    const d = { ...depot(0, 30, 10_000), requested: DEPOT_RULES.store };
    const restocked = restockDepot(d.id, chainOf([d]));
    const after = restocked.chain.depots[d.id];
    expect(after.stock).toBe(DEPOT_RULES.store);
    expect(restocked.chain.warehouses['crest-wh'].stock).toBe(300 - (DEPOT_RULES.store - 30));
    expect(restocked.paid['crest-wh']).toBe(Math.ceil((DEPOT_RULES.store - 30) * depotBuyPrice(d)));
    expect(after.cash).toBe(10_000 - restocked.spent);
    // One load is charged the road once, as the truck runs it (distributorSimulation.haul).
    expect(restocked.chain.trucks['crest-wh'].roadLeft).toBe(startTruckDay(warehouse(0)).roadLeft - runLength('crestview', CITY));
  });

  it("buys only what the till and the owner's savings can pay for; a wrecked depot buys nothing", () => {
    const d = { ...depot(0, 0, 40), requested: 1000 };
    const fromTill = Math.floor((40 - d.rent) / depotBuyPrice(d));
    expect(restockDepot(d.id, chainOf([d])).chain.depots[d.id].stock).toBe(fromTill);
    expect(restockDepot(d.id, chainOf([d]), 100).chain.depots[d.id].stock).toBe(Math.floor((140 - d.rent) / depotBuyPrice(d)));
    const wrecked = { ...d, wrecked: true };
    expect(restockDepot(d.id, chainOf([wrecked]), 1000).chain.depots[d.id].stock).toBe(0);
  });
});

describe('depot hands', () => {
  const doingWell = { ...depot(0, 0), profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(100) };

  it('the owner carts too, and every hand adds a day of carting; a wrecked depot carts nothing', () => {
    expect(cartingPerDay(doingWell)).toBe(DEPOT_RULES.itemsPerHandPerDay);
    expect(cartingPerDay(hire(doingWell, 'hand', WORK_RULES.minimumWage, 1))).toBe(2 * DEPOT_RULES.itemsPerHandPerDay);
    expect(cartingPerDay({ ...doingWell, wrecked: true })).toBe(0);
  });

  it('takes on a hand when there was more to cart than it could, and lets one go when hands stood about', () => {
    expect(wantsHelp(doingWell, cartWorkload({ left: 0, short: true }), 30, DEPOT_STAFF)).toBe(true);
    expect(wantsHelp(doingWell, cartWorkload({ left: 0, short: false }), 30, DEPOT_STAFF)).toBe(false);
    // A depot lets a hand go only when its whole crew (the owner and three hands) has been idle.
    const staffed = hire(hire(hire(doingWell, 'a', WORK_RULES.minimumWage, 1), 'b', WORK_RULES.minimumWage, 2), 'c', WORK_RULES.minimumWage, 3);
    const quiet = startCartDay(staffed);
    expect(helpTooMany(staffed, cartWorkload(quiet), 3 + DEPOT_RULES.daysBetweenChanges, DEPOT_STAFF)).toBe(true);
    expect(helpTooMany(staffed, cartWorkload({ left: DEPOT_RULES.itemsPerHandPerDay, short: false }), 30, DEPOT_STAFF)).toBe(false);
  });

  it('news talks about depots', () => {
    expect(isDepotId(`${CITY}-depot-2`)).toBe(true);
    expect(isDepotId(`${CITY}-shop-2`)).toBe(false);
    const names = (id: string) => ({ ada: 'Ada', bo: 'Bo' })[id] ?? id;
    const hired = { type: 'job', day: 3, marketId: `${CITY}-depot-1`, ownerId: 'ada', workerId: 'bo', change: 'hired', wage: 8 } as const;
    expect(describeWorldEvent(hired, names)).toBe('Ada took on Bo at the depot for 8 coins a day.');
  });
});

describe('depots in a running world', () => {
  it("the city's depots start out with food and owners, and sell to the shops around them", () => {
    let world = createWorldState(2);
    const depots = Object.values(world.markets).filter((m) => m.kind === 'depot');
    expect(depots.length).toBe(DEPOTS.length);
    const madeMoney = new Set<string>();
    for (let day = 0; day < 10; day++) {
      world = endDay(world).world;
      for (const d of depots) if ((world.markets[d.id]?.profitHistory.at(-1) ?? 0) > 0) madeMoney.add(d.id);
    }
    // Most depots sell at a profit within their first ten days.
    expect(madeMoney.size).toBeGreaterThan(depots.length / 2);
  }, 20_000);
});
