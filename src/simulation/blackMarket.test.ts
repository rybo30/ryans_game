import { describe, expect, it } from 'vitest';
import { AVERAGE_TRAITS, type PersonState, type Traits } from './people';
import { BLACK_MARKET_ITEMS, BLACK_MARKET_RULES, blackMarketItem, canSmuggle, matchesBuyers, runBlackMarket } from './blackMarket';
import { createCreatureStore } from './creatureStoreSimulation';
import type { FoodMarketState } from './foodMarketSimulation';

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

describe('a day of the black market', () => {
  const hub = { id: 'port-east', kind: 'port' as const, ownerId: 'owner', townId: 'town', staff: [], income: [] };
  const everyRoll = () => 0; // Smuggler acts, first item, one item, buyers buy.
  const total = (ps: Record<string, PersonState>) => Object.values(ps).reduce((sum, p) => sum + p.bank, 0);
  const base = (over: Partial<PersonState>): PersonState => ({ ...person(10), townId: 'town', ...over }) as PersonState;
  const store = (id: string, goods?: FoodMarketState['goods']): FoodMarketState => ({ ...createCreatureStore(id, 'shopkeeper', 5, 'b-store'), ...(goods ? { goods } : {}) });
  const run = (people: Record<string, PersonState>, stores: Record<string, FoodMarketState> = {}, roll = everyRoll) =>
    runBlackMarket({
      people,
      stores,
      storeTown: Object.fromEntries(Object.keys(stores).map((id) => [id, 'town'])),
      hubs: [hub],
      towns: ['town'],
      savingsOf: (id) => people[id].bank,
      roll,
    });
  /** Coins held by people, the hubs and owners, and the stores' tills, after a day, must match the coins before it. */
  const conserved = (before: Record<string, PersonState>, day: ReturnType<typeof run>) => {
    const fees = Object.values(day.hubFees).reduce((s, n) => s + n, 0) + Object.values(day.ownerFees).reduce((s, n) => s + n, 0);
    const takings = Object.values(day.storeTakings).reduce((s, n) => s + n, 0);
    const costs = Object.values(day.storeCosts).reduce((s, n) => s + n, 0);
    expect(total(day.people) + fees + takings - costs).toBe(total(before));
  };

  it('an import costs 3 coins an item: 2 to the hub, 1 to its owner; the goods go to the smuggler, who sells them to the empty shelf', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }), owner: base({ bank: 500, townId: 'elsewhere' }) };
    const day = run(people, { 'b-store': store('b-store') });
    expect(day.hubFees['port-east']).toBe(2);
    expect(day.ownerFees['port-east']).toBe(1);
    expect(day.stores['b-store'].goods).toEqual({ 'glow-serum': 1 });
    expect(day.people.smuggler.bank).toBe(10 - 3 + 56);
    expect(day.people.smuggler.goods ?? {}).toEqual({});
    conserved(people, day);
  });

  it('a smuggler imports nothing when the town\'s shelves are already full', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }) };
    const day = run(people, { 'b-store': store('b-store', { 'glow-serum': 3 }) });
    expect(day.hubFees).toEqual({});
    expect(day.people.smuggler.goods).toBeUndefined();
  });

  it('a smuggler who cannot pay for the import brings nothing in', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 2 }) };
    const day = run(people, { 'b-store': store('b-store') });
    expect(day.people.smuggler.goods).toBeUndefined();
    expect(day.hubFees).toEqual({});
  });

  it('a store restocks from a smuggler at 70% of the price, and a matching buyer takes goods off the shelf', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }), buyer: base({ bank: 1000, traits: { ambition: 0.9, ruthlessness: 0.5, nerve: 0.9 } }) };
    const day = run(people, { 'b-store': store('b-store') });
    expect(day.storeCosts['b-store']).toBe(56); // 70% of Glow Serum's 80
    expect(day.storeTakings['b-store']).toBe(80);
    expect(day.stores['b-store'].goods).toEqual({});
    expect(day.people.buyer.bank).toBe(920);
    expect(day.people.smuggler.bank).toBe(10 - 3 + 56);
    expect(day.sales).toEqual([{ storeId: 'b-store', ownerId: 'shopkeeper', buyerId: 'buyer', itemId: 'glow-serum', price: 80, quantity: 1 }]);
    conserved(people, day);
  });

  it('a richer buyer takes more of an item than a poorer one', () => {
    const rambo = { ambition: 0.9, ruthlessness: 0.5, nerve: 0.5 };
    const rich = run({ buyer: base({ bank: 2000, traits: rambo }) }, { 'b-store': store('b-store', { 'rambo-rage-cookie': 5 }) });
    const poor = run({ buyer: base({ bank: 300, traits: rambo }) }, { 'b-store': store('b-store', { 'rambo-rage-cookie': 5 }) });
    expect(rich.sales[0].quantity).toBe(2);
    expect(poor.sales[0].quantity).toBe(1);
  });

  it('a buyer can never take more than the shelf holds, or more than they can pay for', () => {
    const rambo = { ambition: 0.9, ruthlessness: 0.5, nerve: 0.5 };
    const day = run({ buyer: base({ bank: 100000, traits: rambo }) }, { 'b-store': store('b-store', { 'rambo-rage-cookie': 3 }) });
    expect(day.sales[0].quantity).toBe(3);
    expect(day.people.buyer.bank).toBe(100000 - 3 * 250);
  });

  it('nobody buys where no one matches the item', () => {
    const day = run({ buyer: base({ bank: 1000 }) }, { 'b-store': store('b-store', { 'rambo-rage-cookie': 5 }) }); // Average ambition is below the high line.
    expect(day.sales).toEqual([]);
  });

  it('nothing happens with no store in reach and no hub', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }) };
    const day = runBlackMarket({ people, stores: {}, storeTown: {}, hubs: [], towns: ['town'], savingsOf: (id) => people[id].bank, roll: everyRoll });
    expect(day.hubFees).toEqual({});
    expect(day.people.smuggler.bank).toBe(10);
  });
});
