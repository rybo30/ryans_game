import { describe, expect, it } from 'vitest';
import { buildingsIn, countyOf, gateOf, TOWNS } from '../world/worldMap';
import {
  collectFromFarms,
  createDistributor,
  DISTRIBUTOR_RULES,
  farmGatePrice,
  haul,
  isWarehouseId,
  roadPerDay,
  runLength,
  startTruckDay,
  truckWorkload,
  WAREHOUSE_STAFF,
  warehouseStore,
} from './distributorSimulation';
import { buyStock, emptySupplyChain, type SupplyChain } from './supplyChain';
import { createFarm } from './farmSimulation';
import { createFoodMarket, restockCost } from './foodMarketSimulation';
import { helpTooMany, hire, wantsHelp, WORK_RULES } from './workSimulation';
import { describeWorldEvent, endDay, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

const building = (town: string, kind: 'farm' | 'warehouse' | 'storefront') => buildingsIn(town).find((b) => b.kind === kind)!.id;
const TIN_FARM = building('tin-street', 'farm');
const CREST_FARM = building('crestview', 'farm');
const CREST_WAREHOUSE = building('crestview', 'warehouse');
const MARTAS = 'tin-street/building-26-8';
const CITY = Object.values(TOWNS).find((t) => t.type === 'urban' && countyOf(t.id) === countyOf('crestview'))!.id;
const CITY_SHOP = building(CITY, 'storefront');

const farm = (id: string, at: string, stock: number) => ({ ...createFarm(id, 'farmer', 8, at), stock });
const warehouse = (stock: number, cash = 500) => ({ ...createDistributor('crest-wh', 'trucker', 10, CREST_WAREHOUSE), stock, cash });
const chainOf = (parts: Partial<SupplyChain>): SupplyChain => {
  const warehouses = parts.warehouses ?? {};
  const trucks = parts.trucks ?? Object.fromEntries(Object.entries(warehouses).map(([id, w]) => [id, startTruckDay(w)]));
  return { ...emptySupplyChain(), farms: parts.farms ?? {}, warehouses, trucks };
};

describe('warehouses on the road', () => {
  it('a run is there and back along the roads, gate to gate, or a short hop inside a town', () => {
    expect(runLength('crestview', 'crestview')).toBe(DISTRIBUTOR_RULES.localRunTiles);
    const a = gateOf('crestview');
    const b = gateOf(CITY);
    expect(runLength('crestview', CITY)).toBe(2 * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)));
    expect(runLength(CITY, 'crestview')).toBe(runLength('crestview', CITY));
  });

  it('the owner drives, and every driver adds a day of road; a wrecked warehouse sends no trucks', () => {
    const w = warehouse(0);
    expect(roadPerDay(w)).toBe(DISTRIBUTOR_RULES.roadPerDriverPerDay);
    expect(roadPerDay(hire(w, 'driver', 8, 1))).toBe(2 * DISTRIBUTOR_RULES.roadPerDriverPerDay);
    expect(roadPerDay({ ...w, wrecked: true })).toBe(0);
  });

  it('loads onto a run already going that way before setting out on a new one, until the road runs out', () => {
    const { truckLoad } = DISTRIBUTOR_RULES;
    let trucks = { roadLeft: 250, roomOnRuns: {}, shortOfDrivers: false };
    const first = haul(trucks, 'to:city', 100, 30);
    expect(first.carried).toBe(30);
    expect(first.trucks.roadLeft).toBe(150);
    trucks = first.trucks;
    // Another order for the same town rides along on the same truck.
    const second = haul(trucks, 'to:city', 100, truckLoad - 30);
    expect(second.trucks.roadLeft).toBe(150);
    // A big order takes another run, and there's only road for one more.
    const third = haul(second.trucks, 'to:city', 100, 2 * truckLoad);
    expect(third.carried).toBe(truckLoad);
    expect(third.trucks.roadLeft).toBe(50);
    expect(third.trucks.shortOfDrivers).toBe(true);
  });
});

describe('shops buying food', () => {
  it("buys from its own town's farms first, then from a warehouse, and pays exactly what that food costs", () => {
    const shop = createFoodMarket('marta', 'marta', 8, MARTAS);
    const chain = chainOf({ farms: { tin: farm('tin', TIN_FARM, 12), crest: farm('crest', CREST_FARM, 500) }, warehouses: { 'crest-wh': warehouse(100) } });
    const bought = buyStock(shop, 30, chain);
    expect(bought.chain.farms.tin.stock).toBe(0); // Its own town's farm first...
    expect(bought.chain.farms.crest.stock).toBe(500); // ...never another town's farm directly...
    expect(bought.chain.warehouses['crest-wh'].stock).toBe(82); // ...but the rest by truck from the warehouse.
    expect(bought.short).toBe(0);
    expect(bought.paid.tin + bought.paid['crest-wh']).toBe(restockCost(shop, 30));
    expect(bought.chain.trucks['crest-wh'].roadLeft).toBe(DISTRIBUTOR_RULES.roadPerDriverPerDay - runLength('crestview', 'tin-street'));
  });

  it("a city shop has no farms of its own: everything comes by truck, and what the trucks can't bring comes from outside", () => {
    const shop = createFoodMarket('city', 'grocer', 12, CITY_SHOP);
    const chain = chainOf({ farms: { crest: farm('crest', CREST_FARM, 500) }, warehouses: { 'crest-wh': warehouse(20) } });
    const bought = buyStock(shop, 30, chain);
    expect(bought.chain.warehouses['crest-wh'].stock).toBe(0);
    expect(bought.short).toBe(10);
    expect(bought.paid['crest-wh']).toBe(restockCost(shop, 20));
    // A wrecked warehouse, or one whose trucks are all out, delivers nothing.
    expect(buyStock(shop, 5, chainOf({ warehouses: { 'crest-wh': { ...warehouse(100), wrecked: true } } })).short).toBe(5);
    const noRoad = chainOf({ warehouses: { 'crest-wh': warehouse(100) }, trucks: { 'crest-wh': { roadLeft: 0, roomOnRuns: {}, shortOfDrivers: false } } });
    const stuck = buyStock(shop, 5, noRoad);
    expect(stuck.short).toBe(5);
    expect(stuck.chain.trucks['crest-wh'].shortOfDrivers).toBe(true);
  });
});

describe('warehouses buying from farms', () => {
  it('fills its store from the nearest farms at the farm-gate price, as far as the money goes', () => {
    const chain = chainOf({ farms: { crest: farm('crest', CREST_FARM, 50), tin: farm('tin', TIN_FARM, 1000) }, warehouses: { 'crest-wh': warehouse(0, 10_000) } });
    const collected = collectFromFarms('crest-wh', chain);
    const after = collected.chain.warehouses['crest-wh'];
    expect(collected.chain.farms.crest.stock).toBe(0); // Its own town's homestead first,
    expect(after.stock).toBe(warehouseStore()); // then up the road until the store is full.
    expect(collected.chain.farms.tin.stock).toBe(1000 - (warehouseStore() - 50));
    expect(collected.paid.crest + collected.paid.tin).toBe(Math.ceil(warehouseStore() * farmGatePrice(after)));
    expect(after.cash).toBe(10_000 - collected.spent);
    expect(farmGatePrice(after)).toBe((10 * DISTRIBUTOR_RULES.farmGatePercent) / 100);
  });

  it("buys only what it can pay for, from the till and the owner's savings; a wrecked warehouse buys nothing", () => {
    const w = warehouse(0, 30);
    const chain = chainOf({ farms: { tin: farm('tin', TIN_FARM, 1000) }, warehouses: { 'crest-wh': w } });
    const fromTill = Math.floor((30 - w.rent) / farmGatePrice(w));
    expect(collectFromFarms('crest-wh', chain).chain.warehouses['crest-wh'].stock).toBe(fromTill);
    expect(collectFromFarms('crest-wh', chain, 60).chain.warehouses['crest-wh'].stock).toBe(Math.floor((90 - w.rent) / farmGatePrice(w)));
    const wrecked = chainOf({ farms: { tin: farm('tin', TIN_FARM, 1000) }, warehouses: { 'crest-wh': { ...w, wrecked: true } } });
    expect(collectFromFarms('crest-wh', wrecked, 1000).chain.warehouses['crest-wh'].stock).toBe(0);
  });
});

describe('truck drivers', () => {
  const doingWell = { ...warehouse(0), profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(100) };

  it('a warehouse doing well takes on a driver when it had more to haul than it could', () => {
    const wantsDriver = (w: typeof doingWell, trucks: ReturnType<typeof startTruckDay>) => wantsHelp(w, truckWorkload(trucks), 30, WAREHOUSE_STAFF);
    const busy = { ...startTruckDay(doingWell), shortOfDrivers: true };
    expect(wantsDriver(doingWell, busy)).toBe(true);
    expect(wantsDriver(doingWell, startTruckDay(doingWell))).toBe(false);
    expect(wantsDriver({ ...doingWell, profitHistory: Array(7).fill(0) }, busy)).toBe(false);
  });

  it('lets a driver go when two days of road went unused, once the last hire has settled in', () => {
    const w = hire(hire(hire(doingWell, 'a', 8, 1), 'b', 8, 2), 'c', 8, 3);
    const driverTooMany = (trucks: ReturnType<typeof startTruckDay>, day: number) => helpTooMany(w, truckWorkload(trucks), day, WAREHOUSE_STAFF);
    const quiet = startTruckDay(w);
    expect(truckWorkload(quiet).idle).toBe(4);
    expect(driverTooMany(quiet, 3 + DISTRIBUTOR_RULES.daysBetweenChanges)).toBe(true);
    expect(driverTooMany(quiet, 4)).toBe(false); // Too soon after the last hire.
    expect(driverTooMany({ ...quiet, roadLeft: DISTRIBUTOR_RULES.roadPerDriverPerDay }, 30)).toBe(false);
  });

  it('news talks about warehouses and truck drivers', () => {
    expect(isWarehouseId('crestview-warehouse-1')).toBe(true);
    expect(isWarehouseId('crestview-shop-1')).toBe(false);
    const names = (id: string) => ({ ada: 'Ada', bo: 'Bo' })[id] ?? id;
    const hired = { type: 'job', day: 3, marketId: 'crestview-warehouse-1', ownerId: 'ada', workerId: 'bo', change: 'hired', wage: 9 } as const;
    expect(describeWorldEvent(hired, names)).toBe('Ada took on Bo as a truck driver for 9 coins a day.');
  });
});

describe('warehouses in a running world', () => {
  it("Crestview's warehouse starts trading, and trucks food from Tin Street's farm to the shops", () => {
    let world: WorldState = tutorialWorld(3);
    const id = Object.keys(world.markets).find((m) => world.markets[m].kind === 'distributor')!;
    expect(world.markets[id].buildingId).toBe(CREST_WAREHOUSE);
    let profitable = 0;
    for (let day = 0; day < 30; day++) {
      world = endDay(world).world;
      if (world.markets[id] && (world.markets[id].profitHistory.at(-1) ?? 0) > 0) profitable++;
    }
    expect(profitable).toBeGreaterThan(0);
  });
});
