import { describe, expect, it } from 'vitest';
import { AVERAGE_TRAITS, type PersonState, type Traits } from './people';
import { BLACK_MARKET_ITEMS, BLACK_MARKET_RULES, blackMarketItem, canSmuggle, matchesBuyers, runSmuggling, smuggleFee } from './blackMarket';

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

  it('the hub takes 1 coin per item, and never a negative fee', () => {
    expect(smuggleFee(7)).toBe(7);
    expect(smuggleFee(0)).toBe(0);
    expect(smuggleFee(-3)).toBe(0);
  });
});

describe('a day of smuggling', () => {
  const hub = { id: 'port-east', kind: 'port' as const, ownerId: 'owner', townId: 'town', staff: [], income: [] };
  const everyRoll = () => 0; // Smuggler acts, first item, one item, buyer buys.
  const total = (ps: Record<string, PersonState>) => Object.values(ps).reduce((sum, p) => sum + p.bank, 0);
  const base = (over: Partial<PersonState>): PersonState => ({ ...person(10), townId: 'town', ...over }) as PersonState;

  it('the smuggler pays the hub 1 coin an item and gets the sale price from the buyer; money is conserved', () => {
    const people: Record<string, PersonState> = {
      smuggler: base({ bank: 10 }),
      buyer: base({ bank: 1000, traits: { ambition: 0.9, ruthlessness: 0.5, nerve: 0.9 } }), // Glow Serum, the first item, needs high nerve and ambition.
      owner: base({ bank: 500, townId: 'elsewhere' }),
    };
    const day = runSmuggling(people, [hub], ['town'], (id) => people[id].bank, everyRoll);
    expect(day.sales.length).toBeGreaterThan(0);
    const sale = day.sales[0];
    expect(sale).toMatchObject({ smugglerId: 'smuggler', buyerIds: ['buyer'], itemId: 'glow-serum' });
    expect(day.fees['port-east']).toBe(smuggleFee(1));
    expect(total(day.people) + day.fees['port-east']).toBe(total(people)); // The fee is held by the hub, so count it there.
  });

  it('a smuggler who is not on the allowance does nothing', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 5000 }), buyer: base({ bank: 1000 }) };
    const day = runSmuggling(people, [hub], ['town'], (id) => people[id].bank, everyRoll);
    expect(day.sales).toEqual([]);
    expect(day.fees).toEqual({});
  });

  it('nothing happens with no hub in reach', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }), buyer: base({ bank: 1000 }) };
    const day = runSmuggling(people, [], ['town'], (id) => people[id].bank, everyRoll);
    expect(day.sales).toEqual([]);
  });

  it('unsold goods are lost, but the fee is still paid', () => {
    const people: Record<string, PersonState> = { smuggler: base({ bank: 10 }) }; // No buyer in town.
    const day = runSmuggling(people, [hub], ['town'], (id) => people[id].bank, everyRoll);
    expect(day.sales).toEqual([]);
    expect(day.fees['port-east']).toBeGreaterThan(0);
    expect(total(day.people)).toBe(total(people) - day.fees['port-east']); // Fee leaves the smuggler's account; the hub holds it.
  });
});
