import { describe, expect, it } from 'vitest';
import { AVERAGE_TRAITS, type PersonState, type Traits } from './people';
import { BLACK_MARKET_ITEMS, BLACK_MARKET_RULES, blackMarketItem, canSmuggle, matchesBuyers, runBlackMarket, stashNeeds, stashTarget, type Goods } from './blackMarket';
import type { GangState } from './gangSimulation';

const traits = (ambition: number, ruthlessness: number, nerve: number): Traits => ({ ambition, ruthlessness, nerve });
const person = (bank: number, jailedUntil: number | null = null): PersonState =>
  ({ name: 'x', role: 'unemployed', bank, homeless: false, homeId: null, townId: 't', traits: AVERAGE_TRAITS, notoriety: 0, jailedUntil }) as PersonState;

describe('the catalogue', () => {
  it('has the nine items from the user’s list, priced 10 to 250', () => {
    expect(BLACK_MARKET_ITEMS).toHaveLength(9);
    for (const item of BLACK_MARKET_ITEMS) {
      expect(item.price).toBeGreaterThanOrEqual(10);
      expect(item.price).toBeLessThanOrEqual(250);
    }
    expect(blackMarketItem('glow-serum').price).toBe(80);
  });

  it('an unknown item is an error', () => {
    expect(() => blackMarketItem('nope')).toThrow();
  });
});

describe('who buys', () => {
  it('a mix of traits must all hold', () => {
    const glow = blackMarketItem('glow-serum');
    expect(matchesBuyers(glow, traits(0.8, 0.5, 0.9))).toBe(true);
    expect(matchesBuyers(glow, traits(0.8, 0.5, 0.5))).toBe(false);
  });

  it('an item for one trait needs only that trait', () => {
    expect(matchesBuyers(blackMarketItem('rambo-rage-cookie'), traits(0.9, 0.1, 0.1))).toBe(true);
    expect(matchesBuyers(blackMarketItem('rambo-rage-cookie'), traits(0.5, 0.9, 0.9))).toBe(false);
  });

  it('a low-nerve item needs low nerve', () => {
    expect(matchesBuyers(blackMarketItem('grippy-socks'), traits(0.5, 0.5, 0.2))).toBe(true);
    expect(matchesBuyers(blackMarketItem('grippy-socks'), traits(0.5, 0.5, 0.5))).toBe(false);
  });

  it('anyone buys an item with no requirement', () => {
    expect(matchesBuyers(blackMarketItem('nuclear-material'), traits(0, 0, 0))).toBe(true);
    expect(matchesBuyers(blackMarketItem('buss-it-dern'), traits(1, 1, 1))).toBe(true);
  });
});

describe('smuggling', () => {
  it('only someone on the allowance, and under 1000 saved, can smuggle', () => {
    expect(canSmuggle(person(10), 30)).toBe(true);
    expect(canSmuggle(person(50), 30)).toBe(false); // not on the allowance
    expect(canSmuggle(person(10, 5), 30)).toBe(false); // in the cells
    expect(canSmuggle(person(BLACK_MARKET_RULES.smugglerExitSavings), 2000)).toBe(false); // saved past the exit line
  });
});

describe('a stash', () => {
  it('is topped up only once it runs low', () => {
    expect([0, 1, 2, 3].map((held) => stashNeeds(held, 3))).toEqual([3, 2, 0, 0]);
    expect(stashNeeds(1, 1)).toBe(0);
  });

  it('is bigger for a gang working more towns, and shared where gangs share a town', () => {
    const gangsIn = (t: string) => (t === 'a' ? ['red'] : t === 'b' ? ['blue', 'red'] : ['blue']);
    expect(stashTarget('red', ['a', 'b', 'c'], gangsIn)).toBe(3 + 2);
    expect(stashTarget('nobody', ['a', 'b', 'c'], gangsIn)).toBe(0);
  });
});

describe('a day of the black market', () => {
  const hub = { id: 'port-east', kind: 'port' as const, ownerId: 'owner', townId: 'town', staff: [], income: [] };
  const everyRoll = () => 0; // Smuggler acts, first item, one item, buyers buy, from the first gang.
  /** The smuggler sets out with one Glow Serum, and nobody troubles them or buys anything. */
  const quietRun = () => {
    const rolls = [0, 0, 0];
    return () => rolls.shift() ?? 0.99;
  };
  const base = (over: Partial<PersonState>): PersonState => ({ ...person(10), townId: 'town', ...over }) as PersonState;
  const thug = () => base({ role: 'gang-member', bank: 0 });
  const gang = (stash: Goods = {}, over: Partial<GangState> = {}): GangState => ({ id: 'crew', name: 'the Crew', bank: 100, memberIds: ['thug'], homeId: null, lastProvided: { thug: 1 }, rackets: {}, stash, ...over });
  const RAMBO = { ambition: 0.9, ruthlessness: 0.5, nerve: 0.5 };
  /** A day, checking that every coin is still somewhere. */
  const run = (cast: Record<string, PersonState>, gangs: GangState[] = [], roll: () => number = everyRoll, turf: Record<string, number> = {}) => {
    const people: Record<string, PersonState> = { ...cast, ...(gangs.length > 0 ? { thug: thug(), thug2: thug() } : {}) };
    const byId = Object.fromEntries(gangs.map((g) => [g.id, g]));
    const day = runBlackMarket({ people, hubs: [hub], towns: ['town'], savingsOf: (id) => people[id].bank, roll, day: 9, gangs: byId, gangsIn: () => Object.keys(byId), turfIn: (g) => turf[g] ?? 0 });
    const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
    const held = (ps: Record<string, PersonState>, gs: Record<string, GangState>) => sum(Object.values(ps).map((p) => p.bank)) + sum(Object.values(gs).map((g) => g.bank));
    expect(held(day.people, day.gangs) + sum(Object.values(day.hubFees)) + sum(Object.values(day.ownerFees))).toBe(held(people, byId));
    return day;
  };

  it('a smuggler pays 3 coins an item to bring goods in, and the gang buys them at 70% of the price for its stash', () => {
    const day = run({ smuggler: base({ bank: 10 }), rich: base({ bank: 500, townId: 'elsewhere' }) }, [gang()], quietRun());
    expect(day.hubFees['port-east']).toBe(2);
    expect(day.ownerFees['port-east']).toBe(1);
    expect(day.gangs.crew.stash).toEqual({ 'glow-serum': 1 });
    expect(day.gangs.crew.bank).toBe(100 - 56);
    expect(day.people.smuggler.bank).toBe(10 - 3 + 56);
    expect(day.people.smuggler.goods).toEqual({});
  });

  it('a gang that cannot pay buys nothing, and the smuggler keeps the goods', () => {
    const day = run({ smuggler: base({ bank: 10 }), rich: base({ bank: 500, townId: 'elsewhere' }) }, [gang({}, { bank: 20 })], quietRun());
    expect(day.people.smuggler.goods).toEqual({ 'glow-serum': 1 });
    expect(day.gangs.crew.bank).toBe(20);
  });

  it('nothing is brought in when the stash is well stocked, or the smuggler cannot pay', () => {
    expect(run({ smuggler: base({ bank: 10 }) }, [gang({ 'glow-serum': 2 })]).hubFees).toEqual({});
    expect(run({ smuggler: base({ bank: 2 }) }, [gang()]).hubFees).toEqual({});
  });

  it('a customer buys from a member out of the stash: the coins go in the kitty and the member has earned their keep', () => {
    const day = run({ buyer: base({ bank: 2000, traits: RAMBO }) }, [gang({ 'rambo-rage-cookie': 3 })]);
    expect(day.sales).toEqual([{ gangId: 'crew', sellerId: 'thug', townId: 'town', buyerId: 'buyer', itemId: 'rambo-rage-cookie', price: 250, quantity: 2 }]);
    expect(day.gangs.crew).toMatchObject({ bank: 600, stash: { 'rambo-rage-cookie': 1 }, lastProvided: { thug: 9 }, trade: { town: 50 } });
    expect(day.people.buyer.bank).toBe(1500);
    expect(day.people.thug.bank).toBe(0);
  });

  it('a customer never takes more than the stash holds, or than the members can shift in a day', () => {
    const buyer = base({ bank: 100000, traits: RAMBO });
    expect(run({ buyer }, [gang({ 'rambo-rage-cookie': 3 })]).sales[0].quantity).toBe(3);
    const busy = run({ buyer, buyer2: buyer }, [gang({ 'rambo-rage-cookie': 20 })]);
    expect(busy.sales.reduce((n, s) => n + s.quantity, 0)).toBe(BLACK_MARKET_RULES.itemsPerSeller);
  });

  it('nobody buys without a match, from a gang whose members are all locked up, or where there is no gang', () => {
    const stash = { 'rambo-rage-cookie': 3 };
    expect(run({ buyer: base({ bank: 1000 }) }, [gang(stash)]).sales).toEqual([]);
    expect(run({ buyer: base({ bank: 1000, traits: RAMBO }) }).sales).toEqual([]);
    const people = { buyer: base({ bank: 1000, traits: RAMBO }), thug: { ...thug(), jailedUntil: 50 } };
    expect(runBlackMarket({ people, hubs: [], towns: ['town'], savingsOf: () => 0, roll: everyRoll, day: 9, gangs: { crew: gang(stash) }, gangsIn: () => ['crew'] }).sales).toEqual([]);
  });

  it('two gangs in a town share its customers by turf, and one that has run out loses the sale to the other', () => {
    const buyer = base({ bank: 1000, traits: RAMBO });
    const both = [gang({ 'rambo-rage-cookie': 3 }), gang({ 'rambo-rage-cookie': 3 }, { id: 'rivals', memberIds: ['thug2'], lastProvided: {} })];
    // They'd buy, and nearly half way along the two gangs' turf is whose customer they are.
    const halfway = () => 0.45;
    expect(run({ buyer }, both, halfway, { crew: 3 }).sales[0].gangId).toBe('crew');
    expect(run({ buyer }, both, halfway, { rivals: 3 }).sales[0].gangId).toBe('rivals');
    expect(run({ buyer }, [{ ...both[0], stash: {} }, both[1]], halfway, { crew: 3 }).sales[0].gangId).toBe('rivals');
  });

  it('what a gang is known to sell fades when it stops selling', () => {
    expect(run({}, [gang({}, { trade: { town: 100 } })]).gangs.crew.trade).toEqual({ town: 90 });
    expect(run({}, [gang({}, { trade: { town: 0.5 } })]).gangs.crew.trade).toBeUndefined();
  });
});
