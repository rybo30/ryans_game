import { describe, expect, it } from 'vitest';
import { AVERAGE_TRAITS, type PersonState, type Traits } from './people';
import { BLACK_MARKET_ITEMS, BLACK_MARKET_RULES, blackMarketItem, canSmuggle, matchesBuyers, smuggleFee } from './blackMarket';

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
