import { describe, expect, it } from 'vitest';
import { isLuxuryLine, LUXURY_LINES, MATERIALS, type Material } from '../world/industry';
import { buildingById, buildingsIn, countyOf, TOWNS } from '../world/worldMap';
import { checkWorld } from './healthChecks';
import { createFactory, createMine, GOODS, isFactoryId, isMineId, lineFor, withLines } from './industrySimulation';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { createBuilder } from './constructionSimulation';
import { chainOf, shareUpChain } from './chainEngine';
import { BUILDING_INDUSTRY, LUXURY_INDUSTRY } from '../config/economy';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';

/** A county with a mining town and a factory town of this material, and those towns. */
const countyWith = (material: Material) => {
  for (const mine of Object.values(TOWNS)) {
    if (mine.type !== 'rural' || mine.industry !== material) continue;
    const works = Object.values(TOWNS).find((t) => t.type === 'suburban' && t.industry === material && countyOf(t.id) === countyOf(mine.id));
    if (works) return { mineTown: mine.id, factoryTown: works.id };
  }
  throw new Error(`no county with a ${material} mine and factory`);
};
const mineIn = (townId: string, material: Material): FoodMarketState => {
  const head = buildingsIn(townId).find((b) => b.kind === 'mine')!;
  return createMine(`${townId}-mine-1`, 'miner', 3, head.id, material);
};
const factoryIn = (townId: string, material: Material): FoodMarketState => {
  const works = buildingsIn(townId).find((b) => b.kind === 'factory')!;
  return createFactory(`${townId}-factory-1`, 'maker', 3, works.id, material);
};
const frontIn = (townId: string) => buildingsIn(townId).find((b) => b.kind === 'storefront')!.id;

describe('mines and factories on the chain engine (2026-12-10)', () => {
  it('a gold, silver or gem mine is in luxury; a stone quarry and a brickworks are in building, with the builders', () => {
    const { mineTown, factoryTown } = countyWith('gold');
    expect(chainOf(mineIn(mineTown, 'gold'))?.industry).toBe(LUXURY_INDUSTRY);
    expect(chainOf(factoryIn(factoryTown, 'gold'))?.industry).toBe(LUXURY_INDUSTRY);
    expect(chainOf(mineIn(mineTown, 'stone'))?.industry).toBe(BUILDING_INDUSTRY);
    expect(chainOf(factoryIn(factoryTown, 'stone'))?.industry).toBe(BUILDING_INDUSTRY);
    expect(chainOf(createBuilder('b', 'x', 3, frontIn(factoryTown)))?.industry).toBe(BUILDING_INDUSTRY);
  });

  it("a jeweller's takings go to its county's gold mines (40%) and goldsmiths (35%), never to silver or stone", () => {
    const { mineTown, factoryTown } = countyWith('gold');
    const gold = mineIn(mineTown, 'gold');
    const silver = { ...mineIn(mineTown, 'silver'), id: 'silver-mine' };
    const smith = factoryIn(factoryTown, 'gold');
    const store = { ...createFoodMarket('jeweller', 'x', 3, frontIn(factoryTown), 'luxury'), material: 'gold' as const };
    const markets = { [gold.id]: gold, 'silver-mine': silver, [smith.id]: smith, jeweller: store };
    const takes = shareUpChain(LUXURY_INDUSTRY, markets, { jeweller: { coins: 300, items: 10 } });
    expect(takes[gold.id]).toEqual({ coins: 120, items: 10 });
    expect(takes[smith.id]).toEqual({ coins: 105, items: 10 });
    expect(takes['silver-mine']).toBeUndefined();
    expect(takes.jeweller.coins).toBe(75);
  });

  it("a builder's loads pay its county's stone quarries and brickworks, so it never waits for bricks", () => {
    const { mineTown, factoryTown } = countyWith('stone');
    const quarry = mineIn(mineTown, 'stone');
    const works = factoryIn(factoryTown, 'stone');
    const firm = createBuilder('firm', 'x', 3, frontIn(factoryTown));
    const takes = shareUpChain(BUILDING_INDUSTRY, { [quarry.id]: quarry, [works.id]: works, firm }, { firm: { coins: 100, items: 4 } });
    expect(takes[quarry.id]).toEqual({ coins: 30, items: 4 });
    expect(takes[works.id]).toEqual({ coins: 25, items: 4 });
    expect(takes.firm).toEqual({ coins: 45, items: 4 });
  });
});

describe('luxury stores', () => {
  it('each takes up the line its county has fewest stores of', () => {
    const front = buildingById(frontIn(countyWith('gold').factoryTown));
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

  it('mines and factories take on workers, and the stores sell their own line\'s goods', () => {
    const hired = events.filter((e) => e.type === 'job' && e.change === 'hired');
    // (By the business's id, not the world at the end: a factory may have hired and then closed. 2026-12-10.)
    expect(hired.filter((e) => e.type === 'job' && isFactoryId(e.marketId)).length).toBeGreaterThan(0);
    expect(hired.filter((e) => e.type === 'job' && isMineId(e.marketId)).length).toBeGreaterThan(0);
    const sales = events.filter((e) => e.type === 'luxury-sales');
    expect(sales.length).toBeGreaterThan(0);
    for (const sale of sales) {
      if (sale.type !== 'luxury-sales') continue;
      expect(sale.items).toHaveLength(sale.buyerIds.length);
      // Every piece in one day's sale is from the same line. (Not checked against the store at the end of the run: a store
      // that closed may have reopened under the same id selling another line. 2026-12-10.)
      const line = (Object.keys(GOODS) as (keyof typeof GOODS)[]).find((l) => sale.items!.every((item) => GOODS[l].includes(item)));
      expect(line && isLuxuryLine(line)).toBe(true);
    }
    // Builders lay loads: the bricks are never short.
    expect(events.some((e) => e.type === 'building-finished' || e.type === 'repaired')).toBe(true);
    expect(checkWorld(world)).toEqual([]);
  });
});
