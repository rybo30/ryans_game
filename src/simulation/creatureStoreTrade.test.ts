/** Buying and selling creatures at creature stores (creatureStoreSimulation.ts, playerCreatureTrade.ts), and older saves with breeders. */
import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { creatureValue, listPrice } from '../creatures/pricing';
import { creaturePanel } from '../npc/creaturePanel';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { buildingsInWorld } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { boughtOutright, createCreatureStore, CREATURE_STORE_RULES, saleList, storeOffer, storePrice, withoutCreature } from './creatureStoreSimulation';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { buyFromStore, sellToStore } from './playerCreatureTrade';
import { storeIn } from './playerStore';
import { createWorldState, describeWorldEvent, endDay, type CreatureSoldEvent, type WorldEvent, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('creature prices', () => {
  it('go by level, the user\'s bands: 20 under 5, 50 to 9, 250 to 19, 1,000 to 29', () => {
    expect([1, 4, 5, 9, 10, 19, 20, 29].map(listPrice)).toEqual([20, 20, 50, 50, 250, 250, 1000, 1000]);
  });

  it('keep rising to a million at 90 and above', () => {
    const prices = [30, 40, 50, 60, 70, 80, 90, 99].map(listPrice);
    expect(prices).toEqual([2700, 7200, 19000, 52000, 140000, 370000, 1000000, 1000000]);
  });
});

describe('a store, on paper', () => {
  const store = { ...createCreatureStore('s', 'o', 8, 'x/b'), pens: [beast(4), beast(30)], consigned: [{ creature: beast(60), sellerId: 'ann', since: 1 }] };

  it('sells creatures of every level: its own, dearer when its pens are empty, and the ones on display at list price', () => {
    expect(saleList(store)).toEqual([
      { index: 0, creature: beast(4), price: storePrice(beast(4), 2) },
      { index: 1, creature: beast(30), price: storePrice(beast(30), 2) },
      { index: 2, creature: beast(60), price: 52000, sellerId: 'ann' },
    ]);
    expect(storePrice(beast(4), CREATURE_STORE_RULES.pens)).toBe(20);
    expect(storePrice(beast(4), 2)).toBeGreaterThan(20);
  });

  it('pays three quarters, at once only for a cheap one', () => {
    expect(storeOffer(beast(4))).toBe(15);
    expect(storeOffer(beast(60))).toBe((creatureValue(beast(60)) * 3) / 4);
    expect([1, 19, 20, 99].map((level) => boughtOutright(beast(level)))).toEqual([true, true, false, false]);
  });

  it('lets one go from the pens or the display', () => {
    expect(withoutCreature(store, 0).pens).toEqual([beast(30)]);
    expect(withoutCreature(store, 2)).toEqual({ pens: store.pens, consigned: undefined });
  });
});

/** A world with one creature store more, in a town with none, and the player with 100 coins and two creatures. */
function worldWithStore(): { world: WorldState; storeId: string; townId: string; ownerId: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    const ownerId = Object.keys(start.people).sort().find((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed');
    if (!front || !ownerId || storeIn(start, townId)) continue;
    const storeId = `${townId}-creature-store-1`;
    const people = {
      ...start.people,
      [ownerId]: { ...start.people[ownerId], role: 'shop-owner' as const },
      [PLAYER_ID]: { ...start.people[PLAYER_ID], bank: 100, creatures: [beast(6), beast(4, 'dragon')] },
    };
    const store = { ...createCreatureStore(storeId, ownerId, 8, front.id), cash: 100, pens: [beast(5, 'sharky'), beast(40)] };
    return { world: { ...start, people, markets: { ...start.markets, [storeId]: store } }, storeId, townId, ownerId };
  }
  throw new Error('no town with an empty storefront and someone out of work');
}
type Person = WorldState['people'][string];
const withPerson = (world: WorldState, id: string, change: Partial<Person>): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], ...change } } });
const withStore = (world: WorldState, id: string, change: object): WorldState => ({ ...world, markets: { ...world.markets, [id]: { ...world.markets[id], ...change } } });

describe('the player at a creature store', () => {
  it('sells a cheap creature for coins on the spot', () => {
    const { world, storeId, townId } = worldWithStore();
    const { world: after, outcome } = sellToStore(world, townId, 0);
    expect(outcome).toMatchObject({ done: true, storeId, price: 37, onDisplay: false });
    expect(after.people[PLAYER_ID].creatures).toEqual([beast(4, 'dragon')]);
    expect(after.markets[storeId].pens).toHaveLength(3);
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) + 37);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
  });

  it('leaves a dear one on display, unpaid, and can take it back for nothing', () => {
    const { world: start, storeId, townId } = worldWithStore();
    const world = withPerson(start, PLAYER_ID, { creatures: [beast(50), beast(4)] });
    const { world: shown, outcome } = sellToStore(world, townId, 0);
    expect(outcome).toMatchObject({ done: true, price: 14250, onDisplay: true });
    expect(shown.people[PLAYER_ID].bank).toBe(100);
    expect(shown.markets[storeId].consigned).toEqual([{ creature: beast(50), sellerId: PLAYER_ID, since: world.day }]);
    expect(checkWorld(shown)).toEqual([]);
    expect(creaturePanel(shown, townId, 'buy').sections[0].lines[2]).toContain('yours, on display for 19000 coins');
    const back = buyFromStore(shown, townId, 2);
    expect(back.outcome).toMatchObject({ done: true, price: 0, takenBack: true });
    expect(back.world.people[PLAYER_ID]).toMatchObject({ bank: 100, creatures: [beast(4), beast(50)] });
  });

  it('pays from the till, then the owner, and if neither has it the creature goes on display', () => {
    const { world, storeId, townId, ownerId } = worldWithStore();
    const short = withPerson(withStore(world, storeId, { cash: 10 }), ownerId, { bank: 50 });
    const after = sellToStore(short, townId, 0).world;
    expect(after.markets[storeId].cash).toBe(0);
    expect(after.people[ownerId].bank).toBe(50 - 27);
    const broke = withPerson(short, ownerId, { bank: 0 });
    expect(sellToStore(broke, townId, 0).outcome).toMatchObject({ done: true, onDisplay: true });
  });

  it('buys a creature of any level; whoever had it on display gets three quarters', () => {
    const { world: start, storeId, townId } = worldWithStore();
    const seller = Object.keys(start.people).find((id) => id !== PLAYER_ID && id !== start.markets[storeId].ownerId)!;
    const world = withPerson(withStore(start, storeId, { consigned: [{ creature: beast(50), sellerId: seller, since: 1 }] }), PLAYER_ID, { bank: 30_000 });
    const own = buyFromStore(world, townId, 1);
    expect(own.outcome).toMatchObject({ done: true, creature: beast(40), price: storePrice(beast(40), 2) });
    const { world: after } = buyFromStore(world, townId, 2);
    expect(after.people[PLAYER_ID]).toMatchObject({ bank: 11_000, creatures: [beast(6), beast(4, 'dragon'), beast(50)] });
    expect(after.people[seller].bank).toBe(world.people[seller].bank + 14_250);
    expect(after.markets[storeId].cash).toBe(100 + 4_750);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
  });

  it('refuses a last creature, a full store, a full party, too little money and an empty place', () => {
    const { world, storeId, townId } = worldWithStore();
    expect(sellToStore(withPerson(world, PLAYER_ID, { creatures: [beast(3)] }), townId, 0).outcome).toMatchObject({ reason: 'last-creature' });
    const full = withStore(world, storeId, {
      pens: Array.from({ length: CREATURE_STORE_RULES.pens }, () => beast(3)),
      consigned: Array.from({ length: CREATURE_STORE_RULES.displaySpaces }, () => ({ creature: beast(50), sellerId: 'x', since: 1 })),
    });
    expect(sellToStore(full, townId, 0).outcome).toMatchObject({ reason: 'no-room' });
    expect(buyFromStore(withPerson(world, PLAYER_ID, { creatures: Array.from({ length: 6 }, () => beast(3)) }), townId, 0).outcome).toMatchObject({ reason: 'party-full' });
    expect(buyFromStore(withPerson(world, PLAYER_ID, { bank: 3 }), townId, 0).outcome).toMatchObject({ reason: 'cannot-afford' });
    expect(buyFromStore(world, townId, 7).outcome).toMatchObject({ reason: 'not-for-sale' });
    expect(sellToStore(world, null, 0).outcome).toMatchObject({ reason: 'out-of-town' });
    expect(buyFromStore(world, world.towns.find((t) => !storeIn(world, t))!, 0).outcome).toMatchObject({ reason: 'no-store' });
  });
});

describe('in the world', () => {
  /** Runs up to `days` days, checking every coin, until `done`. */
  const live = (start: WorldState, days: number, done: (world: WorldState, events: readonly WorldEvent[]) => boolean) => {
    let world = start;
    const events: WorldEvent[] = [];
    for (let day = 0; day < days && !done(world, events); day++) {
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      expect(checkWorld(ended.world)).toEqual([]);
      events.push(...ended.events);
      world = ended.world;
    }
    return { world, events };
  };
  const isSale = (e: WorldEvent): e is CreatureSoldEvent => e.type === 'creature-sold';

  it("the rich buy the player's creature off the display, and the player hears of it and is paid", () => {
    const { world: start, storeId, townId } = worldWithStore();
    const rich = Object.fromEntries(Object.entries(start.people).map(([id, p]) => [id, id !== PLAYER_ID && p.townId === townId ? { ...p, bank: p.bank + 50_000 } : p]));
    const world = withStore({ ...start, people: rich }, storeId, { pens: [], consigned: [{ creature: beast(45), sellerId: PLAYER_ID, since: 1 }] });
    const { events } = live(world, 30, (_, es) => es.some(isSale));
    const sale = events.find(isSale)!;
    expect(sale).toMatchObject({ marketId: storeId, ownerId: PLAYER_ID, level: 45, price: 7200, gets: 5400 });
    expect(describeWorldEvent(sale, (id) => (id === PLAYER_ID ? 'you' : 'Ada'))).toBe('Ada bought your level 45 Rhino at the creature store for 7200 coins. You got 5400 coins, and the store kept the rest.');
  });

  it('someone nearly broke puts their best creature up for sale', () => {
    const { world: start, storeId, townId } = worldWithStore();
    const poor = Object.keys(start.people).sort().find((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed')!;
    const world = withStore(withPerson(start, poor, { bank: 5, creatures: [beast(60)] }), storeId, { pens: [] });
    // (Nobody here can afford it, and they stay poor enough to keep trying.)
    const { world: after } = live(world, 40, (w) => Object.values(w.markets).some((m) => m.consigned?.some((c) => c.sellerId === poor)));
    const shown = Object.values(after.markets).flatMap((m) => m.consigned ?? []).find((c) => c.sellerId === poor);
    expect(shown?.creature.level).toBeGreaterThanOrEqual(60);
  });

  it("an NPC's creature goes home after a while unsold, and everyone's do when the store closes", () => {
    const { world: start, storeId, ownerId } = worldWithStore();
    const seller = Object.keys(start.people).find((id) => id !== PLAYER_ID && id !== ownerId && start.people[id].role === 'worker')!;
    const shown = (since: number, who: string) => ({ creature: beast(90), sellerId: who, since });
    const old = withStore({ ...start, day: 100 }, storeId, { pens: [], consigned: [shown(100 - CREATURE_STORE_RULES.displayDays, seller), shown(1, PLAYER_ID)] });
    const day = endDay(old).world;
    expect(day.people[seller].creatures?.some((c) => c.level === 90)).toBe(true);
    expect(day.markets[storeId].consigned).toEqual([shown(1, PLAYER_ID)]);
    const closed = endDay(withStore(day, storeId, { closeDeclared: true })).world;
    expect(closed.markets[storeId]).toBeUndefined();
    expect(closed.people[PLAYER_ID].creatures?.some((c) => c.level === 90)).toBe(true);
    expect(checkWorld(closed)).toEqual([]);
  });
});

describe('saves', () => {
  const save = (version: number, world: unknown) => {
    const result = parseSave(JSON.parse(JSON.stringify({ version, savedAt: '2026-12-31', mapId: 'test-map', map: ['.=_', '#%~'], player: { x: 40, y: 72, facing: 'left' }, npcs: {}, world: { ...(world as WorldState), msIntoDay: 0 } })));
    if (!result.ok) throw new Error(result.error);
    return result.save.world;
  };

  it('keep the pens, the display and the news', () => {
    const { world, storeId } = worldWithStore();
    const sale: CreatureSoldEvent = { type: 'creature-sold', day: 1, marketId: storeId, ownerId: PLAYER_ID, buyerId: 'x', speciesId: 'rhino', level: 50, price: 19000, gets: 14250 };
    const shown = withStore({ ...world, events: [sale] }, storeId, { consigned: [{ creature: beast(50), sellerId: PLAYER_ID, since: 1 }] });
    const loaded = save(SAVE_VERSION, shown);
    expect(loaded.markets[storeId]).toMatchObject({ pens: shown.markets[storeId].pens, consigned: shown.markets[storeId].consigned });
    expect(loaded.events).toEqual([sale]);
  });

  it('turn an older breeder into a creature store, and close it that night if the town has one', () => {
    const { world, storeId, townId, ownerId } = worldWithStore();
    const breederId = `${townId}-breeder-1`;
    const { [storeId]: store, ...others } = world.markets;
    const breeder = { ...store, id: breederId, kind: 'breeder', pens: Array.from({ length: 9 }, () => beast(4)) };
    const alone = save(35, { ...world, markets: { ...others, [breederId]: breeder } });
    expect(alone.markets[breederId]).toMatchObject({ kind: 'creatureStore' });
    expect(alone.markets[breederId].closeDeclared).toBeUndefined();
    expect(alone.markets[breederId].pens).toHaveLength(CREATURE_STORE_RULES.pens);
    expect(alone.people[ownerId].creatures).toHaveLength(3);
    expect(checkWorld(alone)).toEqual([]);
    const empty = Object.values(others).find((m) => m.kind === 'shop' && townOfBuilding(m.buildingId) === townId)!;
    const { [empty.id]: _shop, ...rest } = others;
    const both = save(35, { ...world, markets: { ...rest, [storeId]: store, [breederId]: { ...breeder, buildingId: empty.buildingId } } });
    expect(both.markets[breederId].closeDeclared).toBe(true);
    expect(both.markets[storeId].closeDeclared).toBeUndefined();
  });
});
