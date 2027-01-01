import { describe, expect, it } from 'vitest';
import { BUILDING_BID_RULES, highestBid, looksChance, mustSell, settleBids, spareCash } from './buildingBids';
import { createWorldState } from './world';

describe('bidding for buildings', () => {
  it('goes to the deepest pocket, for a coin more than the next would have paid', () => {
    expect(settleBids([{ id: 'ann', most: 60 }, { id: 'bob', most: 90 }, { id: 'cal', most: 70 }], 50)).toEqual({ id: 'bob', price: 71 });
  });

  it('goes for the asking price to the only bidder, and to nobody if nobody reaches it', () => {
    expect(settleBids([{ id: 'ann', most: 60 }, { id: 'bob', most: 40 }], 50)).toEqual({ id: 'ann', price: 50 });
    expect(settleBids([{ id: 'ann', most: 49 }], 50)).toBeNull();
    expect(settleBids([], 50)).toBeNull();
  });

  it('never goes for more than the winner would pay, even in a tie', () => {
    expect(settleBids([{ id: 'bob', most: 80 }, { id: 'ann', most: 80 }], 50)).toEqual({ id: 'ann', price: 80 });
  });

  it('lets the rich bid more, but never a silly price, and leaves everybody their cushion', () => {
    const { from, cushion, mostPercent } = BUILDING_BID_RULES;
    expect(highestBid(from - 1, 100)).toBe(0);
    expect(highestBid(from, 100)).toBeGreaterThan(0);
    expect(highestBid(cushion + 400, 1000)).toBeGreaterThan(highestBid(cushion + 200, 1000));
    expect(highestBid(1_000_000, 100)).toBe(mostPercent);
    expect(spareCash(from)).toBe(from - cushion);
  });

  it('is for everybody, the ambitious most of all, and only the hard up have to sell', () => {
    const [person] = Object.values(createWorldState(7).people);
    const of = (ambition: number) => looksChance({ ...person, traits: { ...person.traits, ambition } });
    expect(of(0)).toBeGreaterThan(0);
    expect(of(1)).toBeGreaterThan(of(0));
    expect(mustSell(BUILDING_BID_RULES.sellBelow)).toBe(false);
    expect(mustSell(BUILDING_BID_RULES.sellBelow - 1)).toBe(true);
  });
});
