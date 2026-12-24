import { FOOD_INDUSTRY } from '../config/economy';
import { describe, expect, it } from 'vitest';
import { countyOf } from '../world/worldMap';
import { townOf } from './trucking';
import type { FoodMarketState } from './foodMarketSimulation';
import { canOpenHere, isLastLink, isThriving, isWorking, roomFor, supplyNeed, supplyReady } from './openingRules';
import { createWorldState } from './world';

// Real businesses from a generated world, so their buildings sit in real towns and counties.
const world = createWorldState(1);
const all = Object.values(world.markets);
const shop = all.find((m) => m.kind === 'shop' && all.some((d) => d.kind === 'depot' && townOf(d) === townOf(m)))!;
const town = townOf(shop);
const county = countyOf(town);
const inCounty = (kind: string) => all.find((m) => m.kind === kind && countyOf(townOf(m)) === county)!;
const depot = all.find((m) => m.kind === 'depot' && townOf(m) === town)!;
const warehouse = inCounty('distributor');
const farm = all.find((m) => m.kind === 'farm' && !m.crop && countyOf(townOf(m)) === county)!; // (One growing food.)

const losing = (m: FoodMarketState): FoodMarketState => ({ ...m, profitHistory: Array(30).fill(-1) });
const earning = (m: FoodMarketState): FoodMarketState => ({ ...m, profitHistory: Array(30).fill(5) });
const markets = (...ms: FoodMarketState[]) => Object.fromEntries(ms.map((m) => [m.id, m]));

/** A shop's items per worker (see FOOD_INDUSTRY). */
const SHOP_ITEMS = FOOD_INDUSTRY.links[FOOD_INDUSTRY.links.length - 1].itemsPerWorker;

describe('working and thriving', () => {
  it('a supplier works unless wrecked: one losing money for want of customers still counts (2026-12-10)', () => {
    expect(isWorking({ ...farm, profitHistory: [] })).toBe(true);
    expect(isWorking(earning(farm))).toBe(true);
    expect(isWorking(losing(farm))).toBe(true);
    expect(isWorking({ ...earning(farm), wrecked: true })).toBe(false);
  });

  it('a business thrives once it has made money over a week; a new one has not yet', () => {
    expect(isThriving(earning(shop))).toBe(true);
    expect(isThriving({ ...shop, profitHistory: [5, 5] })).toBe(false);
    expect(isThriving({ ...shop, profitHistory: [20, -1, -1, -1, -1, -1, -1] })).toBe(true);
    expect(isThriving(losing(shop))).toBe(false);
  });
});

describe('opening from the bottom up', () => {
  it('a farm needs nothing below it; a warehouse needs a farm, a depot a warehouse, a shop a depot', () => {
    expect(supplyNeed('farm', town, {})).toBeNull();
    expect(supplyReady('distributor', town, {})).toBe(false);
    expect(supplyReady('distributor', town, markets(earning(farm)))).toBe(true);
    expect(supplyReady('depot', town, markets(earning(farm)))).toBe(false);
    expect(supplyReady('depot', town, markets(earning(warehouse)))).toBe(true);
    expect(supplyReady('shop', town, markets(earning(farm)))).toBe(false);
    expect(supplyReady('shop', town, markets(earning(depot)))).toBe(true);
    // A warehouse in the county can deliver to the shop too.
    expect(supplyReady('shop', town, markets(earning(warehouse)))).toBe(true);
  });

  it("can't open above a link that is wrecked, but can above one waiting for customers", () => {
    expect(supplyReady('shop', town, markets({ ...depot, wrecked: true }))).toBe(false);
    expect(supplyReady('depot', town, markets({ ...warehouse, wrecked: true }))).toBe(false);
    expect(supplyReady('shop', town, markets(losing(depot)))).toBe(true);
  });

  it('opens beside others of its kind only while they all thrive, and have work to spare', () => {
    expect(roomFor('shop', town, {})).toBe(true);
    // Busy enough to share: split two ways, each still has the owner's and a worker's worth (2026-12-10).
    const busy = { ...earning(shop), handled: 4 * SHOP_ITEMS };
    expect(roomFor('shop', town, markets(busy))).toBe(true);
    expect(roomFor('shop', town, markets({ ...busy, handled: 3 * SHOP_ITEMS }))).toBe(false);
    expect(roomFor('shop', town, markets(losing(shop)))).toBe(false);
    expect(roomFor('shop', town, markets({ ...shop, profitHistory: [9] }))).toBe(false);
    expect(canOpenHere('shop', town, markets(earning(depot), busy))).toBe(true);
    expect(canOpenHere('shop', town, markets(earning(depot), losing(shop)))).toBe(false);
  });

  it('kinds with no supply chain need nothing and always have room', () => {
    expect(canOpenHere('vet', town, {})).toBe(true);
  });
});

describe('keeping the chain intact (2026-12-10)', () => {
  it("the last depot in a town and the last warehouse in a county are kept through a losing week; a shop isn't", () => {
    expect(isLastLink(losing(depot), markets(losing(depot)))).toBe(true);
    expect(isLastLink(losing(depot), markets(losing(depot), { ...depot, id: 'second-depot' }))).toBe(false);
    expect(isLastLink(warehouse, markets(warehouse))).toBe(true);
    expect(isLastLink(shop, markets(shop))).toBe(false);
    // A wrecked rival doesn't count: it isn't supplying anyone.
    expect(isLastLink(depot, markets(depot, { ...depot, id: 'second-depot', wrecked: true }))).toBe(true);
  });
});
