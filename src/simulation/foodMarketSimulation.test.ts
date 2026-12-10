import { describe, expect, it } from 'vitest';
import { createFoodMarket, createMartasMarket, dailyRent, FOOD_MARKET_RULES, repairCost, repairProgress, settleWithOwner, workingReserve, type FoodMarketState } from './foodMarketSimulation';

// (2026-12-10: the shops' trading, restocking and pricing moved to the chain engine; see chainEngine.test.ts.)

function market(overrides: Partial<FoodMarketState> = {}): FoodMarketState {
  return { ...createMartasMarket(), ...overrides };
}

describe('repair costs', () => {
  it('come from the rent', () => {
    expect(repairCost(market())).toBe(dailyRent(market()) * FOOD_MARKET_RULES.repairDaysOfRent);
  });
});

describe('settleWithOwner', () => {
  const reserve = workingReserve(market());

  it("banks cash above the working reserve as the owner's profit", () => {
    const result = settleWithOwner(market({ cash: reserve + 30 }), 100);
    expect(result).toMatchObject({ transfer: 30, ownerBank: 130 });
    expect(result.market.cash).toBe(reserve);
  });

  it('leaves the till alone when there is nothing spare and no debt', () => {
    expect(settleWithOwner(market({ cash: reserve - 1 }), 100)).toMatchObject({ transfer: 0, ownerBank: 100 });
  });

  it("covers the till's debt from savings", () => {
    const result = settleWithOwner(market({ cash: -20 }), 100);
    expect(result).toMatchObject({ transfer: -20, ownerBank: 80 });
    expect(result.market.cash).toBe(0);
  });

  it('covers only what savings allow', () => {
    const result = settleWithOwner(market({ cash: -20 }), 5);
    expect(result).toMatchObject({ transfer: -5, ownerBank: 0 });
    expect(result.market.cash).toBe(-15);
  });
});

describe('fixed rent', () => {
  it('is set from the base price when the market is created', () => {
    expect(createFoodMarket('m', 'o', 8, 'b').rent).toBe(8);
  });

  it('is whatever the market was created with, even if the rules change later', () => {
    expect(dailyRent(market({ rent: 20 }))).toBe(20);
  });
});

describe('a wrecked building', () => {
  it('a repair by the council crews, from before builder firms did them, still finishes', () => {
    let m = market({ wrecked: true, cash: 100, repairDaysLeft: FOOD_MARKET_RULES.repairTakesDays });
    for (let day = 1; day < FOOD_MARKET_RULES.repairTakesDays; day++) {
      m = repairProgress(m);
      expect(m.wrecked).toBe(true);
    }
    m = repairProgress(m);
    expect(m.wrecked).toBe(false);
    expect(m.repairDaysLeft).toBeUndefined();
  });
});
