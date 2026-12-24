import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { creatureValue, listPrice } from '../creatures/pricing';
import { parseSave, SAVE_VERSION, type SaveData } from '../save/saveData';
import { buildingsInWorld } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { BREEDER_RULES, breederOffer, breederPrice, createBreeder, forSale, saleList } from './breederSimulation';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { breederIn, buyFromBreeder, sellToBreeder } from './playerBreeder';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('creature prices', () => {
  it('go by level, the user\'s bands: 20 under 5, 50 to 9, 250 to 19, 1,000 to 29', () => {
    expect([1, 4, 5, 9, 10, 19, 20, 29].map(listPrice)).toEqual([20, 20, 50, 50, 250, 250, 1000, 1000]);
  });

  it('keep rising to a million at 90 and above', () => {
    const prices = [30, 40, 50, 60, 70, 80, 90, 99].map(listPrice);
    expect(prices).toEqual([2700, 7200, 19000, 52000, 140000, 370000, 1000000, 1000000]);
  });

  it('are the same for every type', () => {
    expect(breederOffer(beast(7, 'dragon'))).toBe(breederOffer(beast(7, 'sharky')));
  });
});

describe('breeders, on paper', () => {
  it('buy at most of the list price (see BREEDER_RULES) and sell only up to level 10', () => {
    expect(breederOffer(beast(4))).toBe(Math.floor((creatureValue(beast(4)) * BREEDER_RULES.buysAtPercent) / 100));
    expect(breederOffer(beast(12))).toBe(Math.floor((creatureValue(beast(12)) * BREEDER_RULES.buysAtPercent) / 100));
    expect(forSale(beast(10))).toBe(true);
    expect(forSale(beast(11))).toBe(false);
    const breeder = { ...createBreeder('x-breeder-1', 'o', 8, 'x/b'), pens: [beast(4), beast(30), beast(9)] };
    expect(saleList(breeder)).toEqual([
      { index: 0, creature: beast(4), price: breederPrice(beast(4), 3) },
      { index: 2, creature: beast(9), price: breederPrice(beast(9), 3) },
    ]);
  });
});

/** A world with a breeder in a town, and the player with 100 coins and two creatures. */
function worldWithBreeder(): { world: WorldState; breederId: string; townId: string; ownerId: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    const ownerId = Object.keys(start.people)
      .sort()
      .find((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed');
    if (!front || !ownerId) continue;
    const breederId = `${townId}-breeder-1`;
    const people = {
      ...start.people,
      [ownerId]: { ...start.people[ownerId], role: 'shop-owner' as const },
      [PLAYER_ID]: { ...start.people[PLAYER_ID], bank: 100, creatures: [beast(6), beast(4, 'dragon')] },
    };
    const breeder = { ...createBreeder(breederId, ownerId, 8, front.id), cash: 100, pens: [beast(5, 'sharky'), beast(40)] };
    return { world: { ...start, people, markets: { ...start.markets, [breederId]: breeder } }, breederId, townId, ownerId };
  }
  throw new Error('no town with an empty storefront and someone out of work');
}

describe('the player at a breeder', () => {
  it("sells a creature for the breeder's buying price; it goes into the pens", () => {
    const { world, breederId, townId } = worldWithBreeder();
    expect(breederIn(world, townId)).toBe(breederId);
    const { world: after, outcome } = sellToBreeder(world, townId, 0);
    const price = breederOffer(world.people[PLAYER_ID].creatures![0]);
    expect(outcome).toMatchObject({ done: true, breederId, price });
    expect(after.people[PLAYER_ID].creatures).toEqual([beast(4, 'dragon')]);
    expect(after.markets[breederId].pens).toHaveLength(3);
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) + price);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
  });

  it("buys a creature at its list price, but not one above level 10", () => {
    const { world, breederId, townId } = worldWithBreeder();
    const { world: after, outcome } = buyFromBreeder(world, townId, 0);
    const listed = breederPrice(world.markets[breederId].pens![0], world.markets[breederId].pens!.length);
    expect(outcome).toMatchObject({ done: true, price: listed });
    expect(after.people[PLAYER_ID].creatures).toHaveLength(3);
    expect(after.markets[breederId].pens).toEqual([beast(40)]);
    expect(after.markets[breederId].cash).toBe(world.markets[breederId].cash + listed);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
    expect(buyFromBreeder(world, townId, 1).outcome).toMatchObject({ done: false, reason: 'not-for-sale' });
  });

  it("won't take the player's last creature, or more than the pens hold", () => {
    const { world, breederId, townId } = worldWithBreeder();
    const one = sellToBreeder(world, townId, 0).world;
    expect(sellToBreeder(one, townId, 0).outcome).toMatchObject({ done: false, reason: 'last-creature' });
    const full = { ...world, markets: { ...world.markets, [breederId]: { ...world.markets[breederId], pens: Array.from({ length: BREEDER_RULES.pens }, () => beast(3)) } } };
    expect(sellToBreeder(full, townId, 0).outcome).toMatchObject({ done: false, reason: 'pens-full' });
  });

  it('pays from its owner\'s pocket when the till runs short, and refuses when both are empty', () => {
    const { world, breederId, townId, ownerId } = worldWithBreeder();
    const short = { ...world, markets: { ...world.markets, [breederId]: { ...world.markets[breederId], cash: 10 } } };
    const { world: after, outcome } = sellToBreeder(short, townId, 0);
    expect(outcome.done).toBe(true);
    expect(after.markets[breederId].cash).toBe(0);
    const offer = breederOffer(short.people[PLAYER_ID].creatures![0]);
    expect(after.people[ownerId].bank).toBe(short.people[ownerId].bank - (offer - 10));
    expect(totalMoney(after)).toBe(totalMoney(short));
    const broke = { ...short, people: { ...short.people, [ownerId]: { ...short.people[ownerId], bank: 0 } } };
    expect(sellToBreeder(broke, townId, 0).outcome).toMatchObject({ done: false, reason: 'breeder-broke', price: breederOffer(short.people[PLAYER_ID].creatures![0]) });
  });

  it("can't trade out of town, without a breeder, with a full party or without the money", () => {
    const { world, townId } = worldWithBreeder();
    expect(sellToBreeder(world, null, 0).outcome).toMatchObject({ reason: 'out-of-town' });
    const elsewhere = world.towns.find((t) => !breederIn(world, t))!;
    expect(buyFromBreeder(world, elsewhere, 0).outcome).toMatchObject({ reason: 'no-breeder' });
    const crowd = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], creatures: Array.from({ length: 6 }, () => beast(3)) } } };
    expect(buyFromBreeder(crowd, townId, 0).outcome).toMatchObject({ reason: 'party-full' });
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 3 } } };
    const brokeId = breederIn(broke, townId)!;
    expect(buyFromBreeder(broke, townId, 0).outcome).toMatchObject({ reason: 'cannot-afford', price: breederPrice(broke.markets[brokeId].pens![0], broke.markets[brokeId].pens!.length) });
  });
});

describe('breeders in the world', () => {
  it('pay their rent, keep their pens, and money only changes hands', () => {
    const { world, breederId } = worldWithBreeder();
    expect(checkWorld(world)).toEqual([]);
    const ended = endDay(world);
    expect(checkMoney(world, ended.world, ended.money)).toBeNull();
    expect(checkWorld(ended.world)).toEqual([]);
    // (Someone in town may have bought the level 5 as a pet; the level 40 isn't for sale.)
    expect(ended.world.markets[breederId].pens).toContainEqual(beast(40));
    expect(world.markets[breederId].pens).toEqual(expect.arrayContaining(ended.world.markets[breederId].pens!));
  });

  it('hand their creatures to the owner when they close', () => {
    const { world, breederId, ownerId } = worldWithBreeder();
    const failing = {
      ...world,
      people: { ...world.people, [ownerId]: { ...world.people[ownerId], bank: 0 } },
      markets: { ...world.markets, [breederId]: { ...world.markets[breederId], cash: -10_000 } },
    };
    // (Owners on an allowance aren't broke for long, so give it a few days.)
    let current: WorldState = failing;
    const events: WorldEvent[] = [];
    for (let day = 0; day < 20 && current.markets[breederId]; day++) {
      const ended = endDay(current);
      events.push(...ended.events);
      current = ended.world;
    }
    expect(current.markets[breederId]).toBeUndefined();
    // Whoever owned it at the end (a councillor may have bought it out first) takes the creatures home.
    const closed = events.find((e) => e.type === 'shop-closed' && e.marketId === breederId);
    expect(closed).toBeDefined();
    // (The level 5 may have gone to a pet buyer first; the level 40, not for sale, is still there.)
    expect(current.people[closed!.ownerId!].creatures).toContainEqual(beast(40));
    expect(checkWorld(current)).toEqual([]);
  });

  it('keep their pens in a save', () => {
    const { world, breederId } = worldWithBreeder();
    const save: SaveData = {
      version: SAVE_VERSION,
      savedAt: '2026-12-04T12:00:00.000Z',
      mapId: 'test-map',
      map: ['.=_', '#%~'],
      player: { x: 40, y: 72, facing: 'left' },
      npcs: {},
      world: { ...world, msIntoDay: 0 },
    } as SaveData;
    const parsed = parseSave(JSON.parse(JSON.stringify(save)));
    expect(parsed.ok && parsed.save.world.markets[breederId].pens).toEqual(world.markets[breederId].pens);
  });

  it('open in a town that has none, never two in one town', () => {
    let world = withPlayer(createWorldState(5));
    const without = () => world.towns.filter((t) => !Object.values(world.markets).some((m) => m.kind === 'breeder' && townOfBuilding(m.buildingId) === t));
    const before = without().length;
    const events: WorldEvent[] = [];
    for (let day = 0; day < 120; day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
    }
    expect(events.some((e) => e.type === 'shop-opened' && e.marketId?.includes('-breeder-'))).toBe(true);
    expect(without().length).toBeLessThan(before);
    const towns = Object.values(world.markets).filter((m) => m.kind === 'breeder').map((m) => townOfBuilding(m.buildingId));
    expect(new Set(towns).size).toBe(towns.length);
  }, 240_000);
});
