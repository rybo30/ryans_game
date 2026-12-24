/** Food shops changing trade, and tills opening where there are customers (2026-12-23): see openingRules.ts. */
import { describe, expect, it } from 'vitest';
import { buildingsInWorld, TOWNS } from '../world/worldMap';
import { buildingDemand } from './constructionSimulation';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { checkWorld } from './healthChecks';
import { customersFor, tooManyShops, tradesToChangeTo } from './openingRules';
import { townOfBuilding } from './people';
import { createWorldState, describeWorldEvent, endDay, type ChangedTradeEvent, type WorldState } from './world';

const world = createWorldState(1);
const city = world.towns.find((t) => TOWNS[t].type === 'urban')!;
const shopsIn = (w: WorldState, t: string) => Object.values(w.markets).filter((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === t);
const withHandled = (handled: number): Record<string, FoodMarketState> => Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, { ...m, handled }]));
const rich = Array(400).fill(500);

describe('too many food shops', () => {
  it('is when sharing the customers leaves none busy, never for a lone shop', () => {
    expect(tooManyShops(city, withHandled(5))).toBe(true);
    expect(tooManyShops(city, withHandled(100))).toBe(false);
    const one = shopsIn(world, city)[0];
    expect(tooManyShops(city, { [one.id]: { ...one, handled: 1 } })).toBe(false);
  });

  it('lets one become something the town has customers or the county has room for, but not when shops are busy', () => {
    expect(tradesToChangeTo(city, rich, withHandled(5))).toContain('barber');
    expect(tradesToChangeTo(city, [], withHandled(5))).not.toContain('barber');
    expect(tradesToChangeTo(city, rich, withHandled(100))).toEqual([]);
  });
});

describe('customers for a till', () => {
  it('come from the people living there and what they have to spend', () => {
    expect(customersFor('barber', city, rich, world.markets)).toBe(true);
    expect(customersFor('barber', city, rich.slice(0, 5), world.markets)).toBe(false);
    expect(customersFor('barber', city, Array(400).fill(50), world.markets)).toBe(false);
  });

  it('make a storefront worth building even when the food shops do badly', () => {
    const shop = shopsIn(world, city)[0];
    const taken = Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, { ...m, profitHistory: Array(30).fill(0) }]));
    const fronted = new Set(Object.values(taken).map((m) => m.buildingId));
    // Every storefront taken: the city's empty ones get a barber.
    for (const b of buildingsInWorld(city, {})) {
      if (b.kind === 'storefront' && !fronted.has(b.id)) taken[b.id] = createFoodMarket(b.id, shop.ownerId, 3, b.id, 'barber');
    }
    const wanted = (missing: boolean) => buildingDemand(city, 'shop', world.people, taken, {}, 100, missing).wanted;
    expect(wanted(false)).toBe(false);
    expect(wanted(true)).toBe(true);
  });
});

describe('changing trade, day by day', () => {
  it('gives a county with building sites waiting and no builder a builder firm, from a struggling shop', () => {
    // This world starts with no builder, and nowhere empty for one to open: its sites used to wait about 50 days.
    let now = world;
    const news: string[] = [];
    for (let i = 0; i < 25; i++) {
      const ended = endDay(now);
      for (const e of ended.events) if (e.type === 'changed-trade' && /-builder-/.test(e.marketId)) news.push(describeWorldEvent(e, () => 'Sid'));
      now = ended.world;
    }
    expect(news[0]).toMatch(/builder/);
    expect(Object.values(now.markets).filter((m) => m.kind === 'builder').every((m) => m.material === 'stone' && TOWNS[townOfBuilding(m.buildingId)].type !== 'rural')).toBe(true);
    expect(checkWorld(now)).toEqual([]);
  });

  it('keeps the building, owner and staff, leaves the world sound, and makes the news', () => {
    let now = world;
    const seen: { event: ChangedTradeEvent; before: WorldState; after: WorldState }[] = [];
    for (let i = 0; i < 40 && seen.length < 3; i++) {
      const ended = endDay(now);
      for (const e of ended.events) if (e.type === 'changed-trade') seen.push({ event: e, before: now, after: ended.world });
      now = ended.world;
    }
    expect(seen.length).toBeGreaterThan(0);
    for (const { event, before, after } of seen) {
      expect(after.markets[event.formerId]).toBeUndefined();
      expect(after.markets[event.marketId]).toMatchObject({ buildingId: before.markets[event.formerId].buildingId, ownerId: event.ownerId });
      expect(after.markets[event.marketId].kind).not.toBe('shop');
      expect(describeWorldEvent(event, () => 'Sid')).toMatch(/Sid painted over the sign/);
    }
    expect(checkWorld(now)).toEqual([]);
  });
});
