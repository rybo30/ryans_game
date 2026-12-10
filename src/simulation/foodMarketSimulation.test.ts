import { describe, expect, it } from 'vitest';
import { FOOD_PRICE } from '../config/economy';
import {
  affordableRestock,
  applyMarketAction,
  createFoodMarket,
  createMartasMarket,
  creditLimit,
  dailyRent,
  decideMarketAction,
  expectedCustomers,
  FOOD_MARKET_RULES,
  repairBill,
  repairProgress,
  maxPrice,
  minPrice,
  repairCost,
  restockCost,
  scoreMarketActions,
  settleWithOwner,
  supplierCost,
  tradeOneDay,
  workingReserve,
  type DaySales,
  type FoodMarketState,
} from './foodMarketSimulation';

function market(overrides: Partial<FoodMarketState> = {}): FoodMarketState {
  return { ...createMartasMarket(), ...overrides };
}

function sales(overrides: Partial<DaySales> = {}): DaySales {
  return { customers: 10, sold: 10, turnedAway: 0, takings: 80, localSpending: 0, outsideSold: 0, ...overrides };
}

describe("Marta's market", () => {
  it('sells its average product at the food price', () => {
    expect(createMartasMarket()).toMatchObject({ basePrice: FOOD_PRICE.basePrice, price: FOOD_PRICE.basePrice, ownerId: 'marta' });
  });

  it('pays its rent, and 40% of the food price per item to the supplier', () => {
    expect(dailyRent(market())).toBe(FOOD_MARKET_RULES.martaShopRent);
    expect(supplierCost(market())).toBeCloseTo(FOOD_PRICE.basePrice * FOOD_MARKET_RULES.supplierCostPercent / 100);
  });

  it('makes a margin on every item it sells', () => {
    const marginPerItem = FOOD_PRICE.basePrice - supplierCost(market());
    expect(marginPerItem).toBeGreaterThan(0);
  });
});

describe('the rules are shared by every food market', () => {
  it("work out a market's costs from its base price", () => {
    const big = createFoodMarket('big', 'someone', 20, 'b');
    expect(dailyRent(big)).toBe(20);
    // (The even split, 2026-12-10: the depot charges 75% of the price, and owners never sell below it.)
    expect(supplierCost(big)).toBe(15);
    expect(minPrice(big)).toBe(15);
    expect(maxPrice(big)).toBe(40);
    expect(creditLimit(big)).toBe(20 * FOOD_MARKET_RULES.creditLimitDaysOfRent);
  });

  it('round restock bills up to whole coins when the supplier cost is fractional', () => {
    const cheap = createFoodMarket('cheap', 'someone', 5, 'b'); // 3.75 coins per item
    expect(restockCost(cheap, 3)).toBe(12);
  });
});

describe('expectedCustomers', () => {
  it('is the base number at the base price, and drops as the price rises', () => {
    const P = FOOD_PRICE.basePrice;
    expect(expectedCustomers(market({ price: P }))).toBe(FOOD_MARKET_RULES.baseCustomers);
    expect(expectedCustomers(market({ price: 2 * P }))).toBe(FOOD_MARKET_RULES.baseCustomers / 4);
    expect(expectedCustomers(market({ price: P / 2 }))).toBeGreaterThanOrEqual(FOOD_MARKET_RULES.baseCustomers);
  });
});

describe('tradeOneDay', () => {
  it('sells to passing trade and townsfolk, takes the money, and pays rent', () => {
    // random() = 0.5 is an average day: exactly the expected passing trade. Townsfolk bring 4 items' worth of coins.
    const P = FOOD_PRICE.basePrice;
    const budget = 4 * P;
    const passing = FOOD_MARKET_RULES.passingTradeOn ? FOOD_MARKET_RULES.baseCustomers : 0;
    const result = tradeOneDay(market({ cash: 40, stock: 20, price: P }), () => 0.5, budget);
    expect(result.sales).toEqual({ customers: 4 + passing, sold: 4 + passing, turnedAway: 0, takings: P * (4 + passing), localSpending: budget, outsideSold: passing });
    expect(result.market).toMatchObject({ stock: 20 - 4 - passing, cash: 40 + P * (4 + passing) - dailyRent(market()), regulars: 4 });
  });

  it('with no townsfolk spending, only passing trade comes in', () => {
    const passing = FOOD_MARKET_RULES.passingTradeOn ? FOOD_MARKET_RULES.baseCustomers : 0;
    const result = tradeOneDay(market({ cash: 40, stock: 20, price: FOOD_PRICE.basePrice }), () => 0.5);
    expect(result.sales).toEqual({ customers: passing, sold: passing, turnedAway: 0, takings: FOOD_PRICE.basePrice * passing, localSpending: 0, outsideSold: passing });
  });

  it('turns customers away once the shelves are empty, serving townsfolk first', () => {
    const passing = FOOD_MARKET_RULES.passingTradeOn ? FOOD_MARKET_RULES.baseCustomers : 0;
    const budget = 4 * FOOD_PRICE.basePrice;
    const result = tradeOneDay(market({ cash: 0, stock: 4 }), () => 0.5, budget);
    expect(result.sales).toMatchObject({ sold: 4, turnedAway: passing, takings: budget, localSpending: budget });
    expect(result.market.stock).toBe(0);
  });

  it('expects about as many townsfolk as came yesterday, on top of passing trade', () => {
    expect(expectedCustomers(market({ regulars: 4 }))).toBe(expectedCustomers(market()) + 4);
  });

  it('still charges rent on a day with no sales, which can mean debt', () => {
    expect(tradeOneDay(market({ cash: 5, stock: 0 }), () => 0.5).market.cash).toBe(5 - dailyRent(market()));
  });
});

describe('affordableRestock', () => {
  it('spends cash but keeps a day of rent aside, or orders on credit in an emergency, whichever buys more', () => {
    const m = market({ cash: 100, stock: 0 });
    const cost = supplierCost(m);
    const withCash = Math.floor((100 - dailyRent(m)) / cost);
    const onCredit = Math.min(FOOD_MARKET_RULES.emergencyOrder, Math.floor((100 + creditLimit(m)) / cost));
    expect(affordableRestock(m)).toBe(Math.min(FOOD_MARKET_RULES.maxStock, Math.max(withCash, onCredit)));
  });

  it('never overfills the shelves', () => {
    expect(affordableRestock(market({ cash: 1000, stock: FOOD_MARKET_RULES.maxStock - 2 }))).toBe(2);
  });

  it('allows a small order on credit when money is tight', () => {
    expect(affordableRestock(market({ cash: 0, stock: 0 }))).toBe(Math.min(FOOD_MARKET_RULES.maxStock, FOOD_MARKET_RULES.emergencyOrder, Math.floor(creditLimit(market()) / supplierCost(market()))));
  });

  it('allows nothing more once the credit limit is reached', () => {
    expect(affordableRestock(market({ cash: -creditLimit(market()), stock: 0 }))).toBe(0);
  });
});

describe('scoreMarketActions', () => {
  it('strongly favours restocking when the shelves will not last a day', () => {
    const scores = scoreMarketActions(market({ cash: 100, stock: 1, regulars: 10 }), sales());
    expect(scores.restock).toBeGreaterThan(scores['carry-on']);
    expect(scores.restock).toBeGreaterThan(scores['lower-price']);
  });

  it('considers a price rise after selling out', () => {
    expect(scoreMarketActions(market({ stock: 0 }), sales({ turnedAway: 3 }))['raise-price']).toBeGreaterThan(0);
  });

  it('considers a price cut after a slow day', () => {
    // (Priced above the floor: since 2026-12-10 an owner never sells below what the item cost them.)
    expect(scoreMarketActions(market({ cash: 100, stock: 20, price: maxPrice(market()) }), sales({ sold: 3 }))['lower-price']).toBeGreaterThan(0);
  });

  it('respects the price limits', () => {
    const m = market();
    expect(scoreMarketActions(market({ price: minPrice(m), stock: 20 }), sales({ sold: 0 }))['lower-price']).toBe(0);
    expect(scoreMarketActions(market({ price: maxPrice(m), stock: 0 }), sales({ turnedAway: 5 }))['raise-price']).toBe(0);
  });

  it('does not consider restocking when nothing can be bought', () => {
    expect(scoreMarketActions(market({ cash: -creditLimit(market()), stock: 0 }), sales()).restock).toBe(0);
  });
});

describe('decideMarketAction', () => {
  it('turns the chosen kind into a concrete action', () => {
    // Only restocking and carrying on are possible here; a roll of 0 picks the first (restock).
    const m = market({ cash: 100, stock: 2, price: minPrice(market()), regulars: 10 });
    expect(decideMarketAction(m, sales(), () => 0)).toEqual({ kind: 'restock', amount: affordableRestock(m) });
  });

  it('a wrecked shop repairs first, every time, whatever the roll says', () => {
    const wrecked = market({ wrecked: true, cash: 10 });
    const bill = repairBill(wrecked);
    for (const roll of [0, 0.5, 0.999]) {
      expect(decideMarketAction(wrecked, sales(), () => roll, bill)).toEqual({ kind: 'repair', amount: bill });
    }
  });

  it('a wrecked shop carries on until the till and savings cover the bill', () => {
    const wrecked = market({ wrecked: true, cash: 10 });
    expect(decideMarketAction(wrecked, sales(), () => 0, 0)).toEqual({ kind: 'carry-on', amount: 0 });
  });

  it('a wrecked shop does not call the builders twice', () => {
    const wrecked = market({ wrecked: true, cash: 10 });
    expect(decideMarketAction(wrecked, sales(), () => 0, 1000, true)).toEqual({ kind: 'carry-on', amount: 0 });
  });
});

describe('applyMarketAction', () => {
  it('restocking adds stock and costs money', () => {
    expect(applyMarketAction(market({ cash: 50, stock: 5 }), { kind: 'restock', amount: 10 })).toMatchObject({
      cash: 50 - restockCost(market(), 10),
      stock: 15,
    });
  });

  it('price changes set the new price', () => {
    expect(applyMarketAction(market(), { kind: 'raise-price', amount: 9 }).price).toBe(9);
    expect(applyMarketAction(market(), { kind: 'lower-price', amount: 7 }).price).toBe(7);
  });

  it('carrying on changes nothing', () => {
    const m = market();
    expect(applyMarketAction(m, { kind: 'carry-on', amount: 0 })).toBe(m);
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

  it('does not change when the owner changes the price', () => {
    const repriced = applyMarketAction(market(), { kind: 'raise-price', amount: 12 });
    expect(dailyRent(repriced)).toBe(dailyRent(market()));
  });

  it('is whatever the market was created with, even if the rules change later', () => {
    expect(dailyRent(market({ rent: 20 }))).toBe(20);
  });
});

describe('a wrecked building', () => {
  it('sells nothing but still owes rent', () => {
    const result = tradeOneDay(market({ wrecked: true, stock: 10, cash: 50 }), () => 0.5);
    expect(result.sales).toEqual({ customers: 0, sold: 0, turnedAway: 0, takings: 0, localSpending: 0, outsideSold: 0 });
    expect(result.market).toMatchObject({ stock: 10, cash: 50 - dailyRent(market()) });
  });

  it('gets repaired when the owner can afford it, using savings if needed', () => {
    const wrecked = market({ wrecked: true, cash: 10 });
    const cost = repairCost(wrecked);
    expect(cost).toBe(dailyRent(wrecked) * FOOD_MARKET_RULES.repairDaysOfRent);
    expect(scoreMarketActions(wrecked, sales(), cost).repair).toBeGreaterThan(0);
    expect(scoreMarketActions(wrecked, sales(), 0).repair).toBe(0);
  });

  it('only allows repairing or waiting', () => {
    const scores = scoreMarketActions(market({ wrecked: true }), sales(), 1000);
    expect(scores.restock + scores['lower-price'] + scores['raise-price']).toBe(0);
  });

  it('calls in the builders: nothing is paid yet, and it stays shut (the world books the job)', () => {
    const wrecked = market({ wrecked: true, cash: 10 });
    expect(applyMarketAction(wrecked, { kind: 'repair', amount: 80 })).toEqual(wrecked);
    // Once they've been called in, the owner doesn't call them again.
    expect(scoreMarketActions(wrecked, sales(), 1000, true).repair).toBe(0);
    expect(settleWithOwner(wrecked, 500)).toMatchObject({ ownerBank: 500, market: { cash: 10 } });
  });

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
