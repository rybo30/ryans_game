import { describe, expect, it } from 'vitest';
import { isLuxuryLine, LUXURY_LINES, MATERIALS } from '../world/industry';
import { buildingById, buildingsIn, countyOf, quarryIn, TOWNS } from '../world/worldMap';
import { startTruckDay } from './distributorSimulation';
import { dailyHarvest, fieldHands } from './farmSimulation';
import { checkWorld } from './healthChecks';
import {
  createFactory,
  createMine,
  FACTORY_RULES,
  factoryPace,
  GOODS,
  isFactoryId,
  isMineId,
  lineFor,
  make,
  makerTooMany,
  materialStore,
  MINE_RULES,
  minePrice,
  restockStore,
  supplyFactory,
  wantsMaker,
  wholesalePrice,
  withLines,
  workerEarns,
  type IndustryChain,
} from './industrySimulation';
import { createFoodMarket } from './foodMarketSimulation';
import { hire, hiringLine, offeredWage, wantsToHire, WORK_RULES } from './workSimulation';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';

const mineTown = (material: string) => Object.values(TOWNS).find((t) => t.type === 'rural' && t.industry === material)!;
const factoryTown = (material: string) => Object.values(TOWNS).find((t) => t.type === 'suburban' && t.industry === material)!;
const mineIn = (material: (typeof MATERIALS)[number]) => {
  const head = buildingsIn(mineTown(material).id).find((b) => b.kind === 'mine')!;
  return { ...createMine(`${head.townId}-mine-1`, 'miner', 10, head.id, material), cash: 1000 };
};
const factoryOf = (material: (typeof MATERIALS)[number]) => {
  const works = buildingsIn(factoryTown(material).id).find((b) => b.kind === 'factory')!;
  return { ...createFactory(`${works.townId}-factory-1`, 'maker', 10, works.id, material), cash: 10_000 };
};

describe('mines', () => {
  it('a mine works its share of its town\'s quarry like a farm works its fields: a miner per 40 tiles, 4 units a day each', () => {
    const mine = mineIn('gold');
    const heads = buildingsIn(mineTown('gold').id).filter((b) => b.kind === 'mine').length;
    expect(fieldHands(mine)).toBe(Math.max(1, Math.floor(Math.floor(quarryIn(mineTown('gold').id) / heads) / MINE_RULES.tilesPerMiner)));
    expect(dailyHarvest(mine)).toBe(MINE_RULES.unitsPerMinerPerDay);
  });
});

describe('taking on hands, one piece a day each', () => {
  it('a mine or factory hires whenever a day of one more worker brings in more than their wage, even while its own profit is thin', () => {
    const thin = { ...mineIn('gold'), profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(0) };
    expect(0).toBeLessThan(hiringLine());
    expect(workerEarns(thin)).toBeGreaterThan(offeredWage(0));
    expect(wantsToHire(thin, 100, 5, 7)).toBe(false);
    expect(wantsToHire(thin, 100, 5, 7, workerEarns(thin))).toBe(true);
    expect(wantsToHire(thin, 100, 5, 7, offeredWage(0))).toBe(false);
    expect(workerEarns(factoryOf('gold'))).toBeGreaterThan(offeredWage(0));
  });
});

describe('factories', () => {
  it('make as much of their material into goods as the owner and makers can work, and their shelves hold', () => {
    const factory = { ...factoryOf('silver'), materials: 100 };
    expect(make(factory)).toMatchObject({ stock: FACTORY_RULES.goodsPerMakerPerDay, materials: 100 - FACTORY_RULES.goodsPerMakerPerDay, regulars: FACTORY_RULES.goodsPerMakerPerDay });
    expect(make({ ...factory, materials: 1 })).toMatchObject({ stock: 1, materials: 0 });
    const withMaker = hire(factory, 'hand', WORK_RULES.minimumWage, 1);
    expect(factoryPace(withMaker)).toBe(2 * FACTORY_RULES.goodsPerMakerPerDay);
    expect(factoryPace({ ...withMaker, wrecked: true })).toBe(0);
  });

  it('take on a maker while material piles up and goods sell, and let one go only when goods pile up', () => {
    const factory = factoryOf('gems');
    const day = FACTORY_RULES.goodsPerMakerPerDay;
    expect(wantsMaker(make({ ...factory, materials: 5 * day }))).toBe(true);
    expect(wantsMaker(make({ ...factory, materials: day }))).toBe(false);
    const staffed = hire(factory, 'hand', WORK_RULES.minimumWage, 1);
    // Running out of material keeps the makers: they wait for the mines (2026-12-07).
    expect(makerTooMany(make({ ...staffed, materials: 0 }), 20)).toBe(false);
    expect(makerTooMany(make({ ...staffed, materials: 0, stock: 1000 }), 20)).toBe(true);
    expect(makerTooMany(make({ ...staffed, materials: 0, stock: 1000 }), 3)).toBe(false); // Too soon after hiring.
    expect(makerTooMany(make({ ...staffed, materials: 50 }), 20)).toBe(false);
  });

  it('buy their material from the mines of their own line and county, at 20% of their luxury price a unit, brought in by the mines\' trucks', () => {
    for (const material of MATERIALS) {
      const factory = factoryOf(material);
      const mine = { ...mineIn(material), stock: 10, workers: [{ personId: 'd', wage: 8, hiredDay: 1, duty: 'driver' as const }] };
      const otherLine = { ...mineIn(material === 'gold' ? 'silver' : 'gold'), stock: 10 };
      const chain: IndustryChain = { mines: { [mine.id]: mine, [otherLine.id]: otherLine }, factories: { [factory.id]: factory }, trucks: { [mine.id]: startTruckDay(mine) } };
      const supplied = supplyFactory(factory, chain);
      expect(countyOf(mineTown(material).id)).toBe(countyOf(factoryTown(material).id));
      const room = Math.min(10, materialStore(factory));
      expect(supplied.factory.materials).toBe(room);
      expect(supplied.chain.mines[otherLine.id].stock).toBe(10);
      expect(supplied.paid[mine.id]).toBe(Math.ceil(room * minePrice(factory)));
      expect(supplied.spent).toBe(supplied.paid[mine.id]);
      expect(supplied.factory.cash).toBe(factory.cash - supplied.spent);
      // With no driver, nothing comes.
      const noDriver = { ...mine, workers: [] };
      expect(supplyFactory(factory, { ...chain, mines: { [mine.id]: noDriver }, trucks: { [mine.id]: startTruckDay(noDriver) } }).factory.materials).toBe(0);
    }
  });
});

describe('luxury stores', () => {
  it('fill their shelves from their own line\'s factory, paying half their price a piece', () => {
    const factory = { ...factoryOf('gold'), stock: 30, workers: [{ personId: 'd', wage: 8, hiredDay: 1, duty: 'driver' as const }] };
    const front = Object.values(TOWNS)
      .filter((t) => t.type === 'suburban' && t.id !== factoryTown('gold').id && countyOf(t.id) === countyOf(factoryTown('gold').id))
      .flatMap((t) => buildingsIn(t.id))
      .find((b) => b.kind === 'storefront')!;
    const store = { ...createFoodMarket(`${front.townId}-luxury-1`, 'seller', 10, front.id, 'luxury'), price: 100, stock: 0, cash: 5000, material: 'gold' as const };
    const chain: IndustryChain = { mines: {}, factories: { [factory.id]: factory }, trucks: { [factory.id]: startTruckDay(factory) } };
    const restocked = restockStore(store, 20, chain);
    expect(restocked.store.stock).toBe(20);
    expect(restocked.paid[factory.id]).toBe(Math.ceil(20 * wholesalePrice(store)));
    expect(wholesalePrice(store)).toBe(50);
    // A store's own price cuts come out of its margin, not the factory's.
    expect(wholesalePrice({ ...store, price: 70 })).toBe(50);
    expect(restocked.chain.factories[factory.id].stock).toBe(10);
    // A silversmith gets nothing from a goldsmith.
    expect(restockStore({ ...store, material: 'silver' }, 20, chain).store.stock).toBe(0);
  });

  it('each takes up the line its county has fewest stores of', () => {
    const front = buildingById(buildingsIn(factoryTown('gold').id).find((b) => b.kind === 'storefront')!.id);
    const store = (id: string, material?: (typeof MATERIALS)[number]) => ({ ...createFoodMarket(id, 'x', 10, front.id, 'luxury'), ...(material ? { material } : {}) });
    expect(lineFor(front.townId, [])).toBe('gold');
    expect(lineFor(front.townId, [store('a', 'gold')])).toBe('silver');
    expect(lineFor(front.townId, [store('a', 'gold'), store('b', 'silver')])).toBe('gems');
    const lined = withLines({ a: store('a'), b: store('b'), c: store('c'), d: store('d') });
    expect(['a', 'b', 'c', 'd'].map((id) => lined[id].material)).toEqual(['gold', 'silver', 'gems', 'gold']);
    // Never stone: bricks are for the builders, not the luxury stores.
    expect(lineFor(front.townId, [store('a', 'gold'), store('b', 'silver'), store('c', 'gems')])).toBe('gold');
  });
});

describe('the chain in a running world', () => {
  let world: WorldState = createWorldState(2);
  const events: WorldEvent[] = [];
  for (let day = 0; day < 90; day++) {
    const ended = endDay(world);
    events.push(...ended.events);
    world = ended.world;
  }

  it('every county starts with its mines, its factories, and luxury stores of every line', () => {
    const start = createWorldState(2);
    const kinds = (k: string) => Object.values(start.markets).filter((m) => m.kind === k);
    expect(new Set(kinds('mine').map((m) => m.material))).toEqual(new Set(MATERIALS));
    expect(new Set(kinds('factory').map((m) => m.material))).toEqual(new Set(MATERIALS));
    expect(new Set(kinds('luxury').map((m) => m.material))).toEqual(new Set(LUXURY_LINES));
    for (const m of [...kinds('mine'), ...kinds('factory')]) expect(m.material).toBe(TOWNS[buildingById(m.buildingId).townId].industry);
  });

  it('miners dig, factories take on makers and drivers, and the stores sell their own line\'s goods', () => {
    const hired = events.filter((e) => e.type === 'job' && e.change === 'hired');
    // (By the business's id, not the world at the end: a factory may have hired and then closed. 2026-12-10.)
    expect(hired.filter((e) => e.type === 'job' && isFactoryId(e.marketId)).length).toBeGreaterThan(0);
    expect(hired.filter((e) => e.type === 'job' && isMineId(e.marketId)).length).toBeGreaterThan(0);
    const sales = events.filter((e) => e.type === 'luxury-sales');
    expect(sales.length).toBeGreaterThan(0);
    for (const sale of sales) {
      if (sale.type !== 'luxury-sales') continue;
      const line = world.markets[sale.marketId]?.material;
      expect(sale.items).toHaveLength(sale.buyerIds.length);
      // (A store that has closed by the end of the run is no longer in the world: its items must still be one line's goods.)
      if (line === undefined) {
        for (const item of sale.items!) expect(Object.values(GOODS).some((goods) => goods.includes(item))).toBe(true);
        continue;
      }
      expect(isLuxuryLine(line)).toBe(true);
      if (isLuxuryLine(line)) for (const item of sale.items!) expect(GOODS[line]).toContain(item);
    }
    expect(checkWorld(world)).toEqual([]);
  });
});
