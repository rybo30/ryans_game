import { describe, expect, it } from 'vitest';
import { createMartasMarket, type FoodMarketState } from './foodMarketSimulation';
import {
  bearable,
  collect,
  createTinStreetCrew,
  demandBurden,
  GANG_RULES,
  isCollectionDue,
  punishmentFor,
  scoreGangResponse,
  scoreOwnerResponse,
  watchMarket,
  type GangState,
  type RacketState,
} from './gangSimulation';

const MARKET = 'marta-shop';

function racket(overrides: Partial<RacketState> = {}): RacketState {
  return { demand: 50, nextCollectionDay: 3, strikes: 0, timesPunished: 0, incomeSeen: 200, ...overrides };
}

function gang(overrides: Partial<RacketState> = {}): GangState {
  const crew = createTinStreetCrew(MARKET);
  return { ...crew, rackets: { [MARKET]: racket(overrides) } };
}

function market(overrides: Partial<FoodMarketState> = {}): FoodMarketState {
  return { ...createMartasMarket(), stock: 20, cash: 30, ...overrides };
}

/** A random() that returns these values in turn: first the owner's roll, then the gang's. */
function rolls(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('the Tin Street Crew', () => {
  it('starts with a flat demand on its target, first collecting on day 3', () => {
    expect(createTinStreetCrew(MARKET).rackets[MARKET]).toEqual({
      demand: GANG_RULES.startingDemand,
      nextCollectionDay: GANG_RULES.collectEveryDays,
      strikes: 0,
      timesPunished: 0,
      incomeSeen: 0,
    });
  });
});

describe('watching and timing', () => {
  it("adds up the market's daily profit", () => {
    const watched = watchMarket(watchMarket(gang({ incomeSeen: 0 }), MARKET, 40), MARKET, -10);
    expect(watched.rackets[MARKET].incomeSeen).toBe(30);
  });

  it('ignores markets it has no racket on', () => {
    const g = gang();
    expect(watchMarket(g, 'elsewhere', 40)).toBe(g);
  });

  it('collects on or after the due day, but leaves a wrecked market alone', () => {
    expect(isCollectionDue(racket({ nextCollectionDay: 3 }), market(), 2)).toBe(false);
    expect(isCollectionDue(racket({ nextCollectionDay: 3 }), market(), 3)).toBe(true);
    expect(isCollectionDue(racket({ nextCollectionDay: 3 }), market({ wrecked: true }), 3)).toBe(false);
  });
});

describe("the owner's decision", () => {
  it('can only refuse a demand they cannot afford', () => {
    expect(scoreOwnerResponse(racket({ demand: 50 }), 49, 1000)).toEqual({ pay: 0, refuse: 1 });
  });

  it('leans towards paying a small demand and refusing a big one', () => {
    const small = scoreOwnerResponse(racket({ demand: 40 }), 1000, 200);
    const big = scoreOwnerResponse(racket({ demand: 200 }), 1000, 200);
    expect(small.pay).toBeGreaterThan(small.refuse);
    expect(big.refuse).toBeGreaterThan(big.pay);
  });

  it('is more willing to pay after being punished', () => {
    const calm = scoreOwnerResponse(racket({ demand: 100, timesPunished: 0 }), 1000, 200);
    const scared = scoreOwnerResponse(racket({ demand: 100, timesPunished: 3 }), 1000, 200);
    expect(scared.pay).toBeGreaterThan(calm.pay);
  });

  it('will not pay far more than their profit, however scared', () => {
    expect(scoreOwnerResponse(racket({ demand: 300, timesPunished: 3 }), 1000, 200).pay).toBe(0);
  });
});

describe("the gang's decision", () => {
  it('wants more when the demand is a small share of the profit, and settles when it is large', () => {
    const cheap = scoreGangResponse('pay', racket({ demand: 20 }), 200);
    const steep = scoreGangResponse('pay', racket({ demand: 180 }), 200);
    expect(cheap.raise).toBeGreaterThan(cheap.keep);
    expect(steep.keep).toBeGreaterThan(steep.raise);
  });

  it('punishes refusals, more keenly with each one in a row', () => {
    const first = scoreGangResponse('refuse', racket({ demand: 50, strikes: 0 }), 200);
    const third = scoreGangResponse('refuse', racket({ demand: 50, strikes: 2 }), 200);
    expect(third.punish).toBeGreaterThan(first.punish);
    expect(first.raise + first.keep).toBe(0);
  });

  it('may back off after a refusal if it asked for too much, but not below the minimum', () => {
    expect(scoreGangResponse('refuse', racket({ demand: 300 }), 200).lower).toBeGreaterThan(0);
    expect(scoreGangResponse('refuse', racket({ demand: GANG_RULES.minDemand }), 200).lower).toBe(0);
  });

  it('escalates punishments: half the stock, then all of it, then the building', () => {
    expect([1, 2, 3, 4].map(punishmentFor)).toEqual(['stole-half', 'stole-all', 'wrecked', 'wrecked']);
  });
});

describe('demandBurden', () => {
  it('is the demand as a share of recent profit, never dividing by zero', () => {
    expect(demandBurden(50, 200)).toBe(0.25);
    expect(demandBurden(50, -40)).toBe(50);
  });
});

describe('rich owners', () => {
  it('can bear the business\'s income since the last visit plus a share of their savings', () => {
    expect(bearable(200, 0)).toBe(200);
    expect(bearable(200, 100_000)).toBe(200 + (100_000 * GANG_RULES.savingsSharePercent) / 100);
    expect(bearable(200, -50)).toBe(200);
  });

  it('are pressed harder: a demand that is too much for a poor owner\'s till is one a rich owner pays and the gang raises', () => {
    const heavy = gang({ demand: 150, incomeSeen: 100 });
    const poor = scoreOwnerResponse(heavy.rackets[MARKET], 5000, bearable(100, 0));
    const rich = scoreOwnerResponse(heavy.rackets[MARKET], 5000, bearable(100, 1_000_000));
    expect(rich.pay / rich.refuse).toBeGreaterThan(poor.pay / poor.refuse);
    // Paid by someone with a fortune, the gang sees room for more.
    const paidRich = collect(heavy, market(), 5000, 3, rolls(0, 0), 'pay', 1_000_000);
    expect(paidRich.collection.response).toBe('raise');
    const paidPoor = collect(heavy, market(), 5000, 3, rolls(0, 0), 'pay', 0);
    expect(paidPoor.collection.response).not.toBe('raise');
  });
});

describe('collect', () => {
  it('when the owner pays: money moves from savings, then the till, to the gang', () => {
    // Roll 0 picks the first option: the owner pays, the gang raises.
    const result = collect(gang({ demand: 50 }), market({ cash: 30 }), 40, 3, rolls(0, 0));
    expect(result.collection).toMatchObject({ outcome: 'pay', response: 'raise', nextDemand: 60, recentIncome: 200 });
    expect(result.ownerBank).toBe(0);
    expect(result.market.cash).toBe(20);
    expect(result.gang.bank).toBe(50);
  });

  it('when the owner pays: strikes reset, the next visit is booked, and the income count starts over', () => {
    const result = collect(gang({ strikes: 2 }), market(), 500, 9, rolls(0, 0));
    expect(result.gang.rackets[MARKET]).toMatchObject({ strikes: 0, nextCollectionDay: 9 + GANG_RULES.collectEveryDays, incomeSeen: 0 });
  });

  it('when the owner refuses and the gang punishes: half the stock is stolen first', () => {
    // Owner can't afford it, so must refuse; demand is at the minimum, so the gang can only punish.
    const result = collect(gang({ demand: GANG_RULES.minDemand }), market({ stock: 9, cash: 0 }), 0, 3, rolls(0, 0));
    expect(result.collection).toMatchObject({ outcome: 'refuse', response: 'punish', punishment: 'stole-half', stolen: 5 });
    expect(result.market.stock).toBe(4);
    expect(result.gang.bank).toBe(0);
    expect(result.gang.rackets[MARKET]).toMatchObject({ strikes: 1, timesPunished: 1 });
  });

  it('a third refusal in a row wrecks the building', () => {
    const result = collect(gang({ demand: GANG_RULES.minDemand, strikes: 2 }), market({ stock: 9, cash: 0 }), 0, 3, rolls(0, 0));
    expect(result.collection.punishment).toBe('wrecked');
    expect(result.market).toMatchObject({ wrecked: true, stock: 0 });
  });

  it("never touches the owner's bank account", () => {
    const result = collect(gang({ demand: 5000 }), market(), 1000, 3, rolls(0.99, 0.99));
    expect(result.collection.outcome).toBe('refuse');
    expect(result.ownerBank).toBe(1000);
  });

  it('the gang can back off after a refusal', () => {
    // A huge demand: the owner refuses; roll 0 then picks 'lower', the gang's first possible option.
    const result = collect(gang({ demand: 500 }), market(), 1000, 3, rolls(0.99, 0));
    expect(result.collection).toMatchObject({ outcome: 'refuse', response: 'lower', nextDemand: 400, punishment: null });
    expect(result.market.stock).toBe(20);
  });
});
