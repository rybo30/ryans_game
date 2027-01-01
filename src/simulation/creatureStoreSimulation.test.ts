import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { countOf, ITEMS, withItem } from '../creatures/items';
import { buildingsInWorld } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { createCreatureStore, CREATURE_STORE_RULES } from './creatureStoreSimulation';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { buyItem, medicineTarget, revived, storeIn, usedItem, useOnParty } from './playerStore';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';
import { averageProfit, hiringLine } from './workSimulation';

const beast = (level: number, health: number): Creature => ({ speciesId: 'rhino', level, attack: level, health });

/** A world with a creature store in a town, and the player with 20 coins and two creatures. */
function worldWithStore(): { world: WorldState; storeId: string; townId: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    const ownerId = Object.keys(start.people)
      .sort()
      .find((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed');
    if (!front || !ownerId) continue;
    const storeId = `${townId}-creature-store-1`;
    const people = {
      ...start.people,
      [ownerId]: { ...start.people[ownerId], role: 'shop-owner' as const },
      [PLAYER_ID]: { ...start.people[PLAYER_ID], bank: 20, creatures: [beast(6, 2), beast(8, 0)] },
    };
    return { world: { ...start, people, markets: { ...start.markets, [storeId]: { ...createCreatureStore(storeId, ownerId, 8, front.id), cash: 100 } } }, storeId, townId };
  }
  throw new Error('no town with an empty storefront and someone out of work');
}

const withBag = (world: WorldState, items: Partial<Record<keyof typeof ITEMS, number>>): WorldState => ({
  ...world,
  people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], items } },
});

describe('the bag', () => {
  it('adds and takes away items, dropping any that run out', () => {
    expect(withItem(undefined, 'medicine', 2)).toEqual({ medicine: 2 });
    expect(withItem({ medicine: 1, revive: 1 }, 'medicine', -1)).toEqual({ revive: 1 });
    expect(() => withItem({}, 'revive', -1)).toThrow();
  });
});

describe('the player at a creature store', () => {
  it('buys one item at its price; the money goes to the store', () => {
    const { world, storeId, townId } = worldWithStore();
    expect(storeIn(world, townId)).toBe(storeId);
    const { world: after, outcome } = buyItem(world, townId, 'revive');
    expect(outcome).toEqual({ done: true, storeId, item: 'revive', price: 5 });
    expect(countOf(after.people[PLAYER_ID].items, 'revive')).toBe(1);
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - 5);
    expect(after.markets[storeId].cash).toBe(world.markets[storeId].cash + 5);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
  });

  it('sells at the agreed prices: foods 1, medicine 3, revives 5', () => {
    expect([ITEMS['fire-food'].price, ITEMS['air-food'].price, ITEMS.medicine.price, ITEMS.revive.price]).toEqual([1, 1, 3, 5]);
  });

  it("can't buy out of town, where there's no store, or without the money", () => {
    const { world, townId, storeId } = worldWithStore();
    expect(buyItem(world, null, 'medicine').outcome).toMatchObject({ done: false, reason: 'out-of-town' });
    const elsewhere = world.towns.find((t) => !storeIn(world, t))!;
    expect(buyItem(world, elsewhere, 'medicine').outcome).toMatchObject({ done: false, reason: 'no-store' });
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 2 } } };
    expect(buyItem(broke, townId, 'medicine').outcome).toMatchObject({ done: false, reason: 'cannot-afford' });
    expect(buyItem(broke, townId, 'earth-food').outcome.done).toBe(true);
    const wrecked = { ...world, markets: { ...world.markets, [storeId]: { ...world.markets[storeId], wrecked: true } } };
    expect(buyItem(wrecked, townId, 'medicine').outcome).toMatchObject({ done: false, reason: 'no-store' });
  });
});

describe('using medicine and revives', () => {
  it('medicine heals the most hurt creature still standing, fully', () => {
    expect(medicineTarget([beast(6, 5), beast(8, 0), beast(9, 3)])).toBe(2);
    expect(medicineTarget([beast(6, 6), beast(8, 0)])).toBe(-1);
    const { world } = worldWithStore();
    const { world: after, outcome } = useOnParty(withBag(world, { medicine: 2 }), 'medicine');
    expect(outcome).toMatchObject({ done: true, index: 0 });
    expect(after.people[PLAYER_ID].creatures![0].health).toBe(6);
    expect(after.people[PLAYER_ID].items).toEqual({ medicine: 1 });
  });

  it('a revive brings the first knocked-out creature back at half health', () => {
    expect(revived(beast(8, 0)).health).toBe(4);
    expect(revived(beast(1, 0)).health).toBe(1);
    const { world } = worldWithStore();
    const { world: after, outcome } = useOnParty(withBag(world, { revive: 1 }), 'revive');
    expect(outcome).toMatchObject({ done: true, index: 1 });
    expect(after.people[PLAYER_ID].creatures![1].health).toBe(4);
    expect(after.people[PLAYER_ID].items).toEqual({});
    expect(checkWorld(after)).toEqual([]);
  });

  it("isn't used up when there's none left or nobody needs it", () => {
    const { world } = worldWithStore();
    expect(useOnParty(world, 'medicine').outcome).toMatchObject({ done: false, reason: 'none-left' });
    const fine = { ...withBag(world, { revive: 1 }) };
    fine.people[PLAYER_ID] = { ...fine.people[PLAYER_ID], creatures: [beast(6, 6)] };
    expect(useOnParty(fine, 'revive').outcome).toMatchObject({ done: false, reason: 'nobody-needs-it' });
  });

  it('a food put out in battle leaves the bag', () => {
    const { world } = worldWithStore();
    expect(usedItem(withBag(world, { 'fire-food': 2 }), 'fire-food').people[PLAYER_ID].items).toEqual({ 'fire-food': 1 });
  });
});

describe('creature stores in the world', () => {
  it('pay their rent, and money only changes hands', () => {
    const { world, storeId } = worldWithStore();
    expect(checkWorld(world)).toEqual([]);
    const ended = endDay(world);
    expect(checkMoney(world, ended.world, ended.money)).toBeNull();
    expect(checkWorld(ended.world)).toEqual([]);
    // Still open, with nobody but the player to buy (until NPCs own creatures).
    expect(ended.world.markets[storeId]).toMatchObject({ kind: 'creatureStore', regulars: 0 });
  });

  it('open in a town that has none, and a second only once the town's stores earn very well (the user, 2026-12-31)', () => {
    let world = withPlayer(createWorldState(5));
    const without = () => world.towns.filter((t) => !Object.values(world.markets).some((m) => m.kind === 'creatureStore' && townOfBuilding(m.buildingId) === t));
    const before = without().length;
    const events: WorldEvent[] = [];
    // (250 days: stores open slowly in a county with less empty storefront than before, so 60 days is no longer enough. The municipal building's plot, and the new layouts it brings, moved the first opening to day 211.)
    for (let day = 0; day < 250; day++) {
      const ended = endDay(world);
      for (const e of ended.events) {
        if (e.type !== 'shop-opened' || !e.marketId?.includes('-creature-store-')) continue;
        const rivals = Object.values(world.markets).filter((m) => m.kind === 'creatureStore' && townOfBuilding(m.buildingId) === townOfBuilding(ended.world.markets[e.marketId!].buildingId) && ended.world.markets[m.id]);
        // (As they stood at the end of the day: that's when it opened.)
        for (const r of rivals) expect(averageProfit(ended.world.markets[r.id])).toBeGreaterThanOrEqual(hiringLine() * CREATURE_STORE_RULES.competitorAtProfitMultiple);
      }
      events.push(...ended.events);
      world = ended.world;
    }
    expect(events.some((e) => e.type === 'shop-opened' && e.marketId?.includes('-creature-store-'))).toBe(true);
    expect(without().length).toBeLessThan(before);
    const storeTowns = Object.values(world.markets).filter((m) => m.kind === 'creatureStore').map((m) => townOfBuilding(m.buildingId));
    expect(new Set(storeTowns).size).toBeGreaterThan(20);
  }, 480_000);
});
