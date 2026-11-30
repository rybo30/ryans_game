import { describe, expect, it } from 'vitest';
import {
  affordableRestock,
  applyShopAction,
  createMartasShop,
  CREDIT_LIMIT,
  DAILY_RENT,
  decideShopAction,
  EMERGENCY_ORDER,
  expectedCustomers,
  MAX_PRICE,
  MAX_STOCK,
  MIN_PRICE,
  scoreShopActions,
  tradeOneDay,
  WHOLESALE_COST,
  type DaySales,
  type ShopState,
} from './shop';

function shop(overrides: Partial<ShopState> = {}): ShopState {
  return { ...createMartasShop(), ...overrides };
}

function sales(overrides: Partial<DaySales> = {}): DaySales {
  return { customers: 10, sold: 10, turnedAway: 0, takings: 50, ...overrides };
}

describe('expectedCustomers', () => {
  it('drops as the price rises', () => {
    expect(expectedCustomers(4)).toBeGreaterThan(expectedCustomers(5));
    expect(expectedCustomers(5)).toBe(10);
    expect(expectedCustomers(10)).toBe(2.5);
  });
});

describe('tradeOneDay', () => {
  it('sells to customers, takes the money, and pays rent', () => {
    // random() = 0.5 is an average day: exactly the expected customers.
    const result = tradeOneDay(shop({ money: 40, stock: 20, price: 5 }), () => 0.5);
    expect(result.sales).toEqual({ customers: 10, sold: 10, turnedAway: 0, takings: 50 });
    expect(result.shop).toMatchObject({ stock: 10, money: 40 + 50 - DAILY_RENT });
  });

  it('turns customers away once the shelves are empty', () => {
    const result = tradeOneDay(shop({ money: 0, stock: 4, price: 5 }), () => 0.5);
    expect(result.sales).toMatchObject({ sold: 4, turnedAway: 6, takings: 20 });
    expect(result.shop.stock).toBe(0);
  });

  it('still charges rent on a day with no sales, which can mean debt', () => {
    const result = tradeOneDay(shop({ money: 5, stock: 0 }), () => 0.5);
    expect(result.shop.money).toBe(5 - DAILY_RENT);
  });
});

describe('affordableRestock', () => {
  it('spends cash but keeps a day of rent aside', () => {
    expect(affordableRestock(shop({ money: DAILY_RENT + 10 * WHOLESALE_COST, stock: 0 }))).toBe(10);
  });

  it('never overfills the shelves', () => {
    expect(affordableRestock(shop({ money: 1000, stock: MAX_STOCK - 2 }))).toBe(2);
  });

  it('allows a small order on credit when money is tight', () => {
    expect(affordableRestock(shop({ money: 0, stock: 0 }))).toBe(EMERGENCY_ORDER);
  });

  it('allows nothing more once the credit limit is reached', () => {
    expect(affordableRestock(shop({ money: -CREDIT_LIMIT, stock: 0 }))).toBe(0);
  });
});

describe('scoreShopActions', () => {
  it('strongly favours restocking when the shelves will not last a day', () => {
    const scores = scoreShopActions(shop({ money: 100, stock: 2, price: 5 }), sales());
    expect(scores.restock).toBeGreaterThan(scores['carry-on']);
    expect(scores.restock).toBeGreaterThan(scores['lower-price']);
  });

  it('considers a price rise after selling out', () => {
    expect(scoreShopActions(shop({ stock: 0 }), sales({ turnedAway: 3 }))['raise-price']).toBeGreaterThan(0);
  });

  it('considers a price cut after a slow day', () => {
    const scores = scoreShopActions(shop({ money: 100, stock: 20, price: 5 }), sales({ sold: 3 }));
    expect(scores['lower-price']).toBeGreaterThan(0);
  });

  it('respects the price limits', () => {
    expect(scoreShopActions(shop({ price: MIN_PRICE, stock: 20 }), sales({ sold: 0 }))['lower-price']).toBe(0);
    expect(scoreShopActions(shop({ price: MAX_PRICE, stock: 0 }), sales({ turnedAway: 5 }))['raise-price']).toBe(0);
  });

  it('does not consider restocking when nothing can be bought', () => {
    expect(scoreShopActions(shop({ money: -CREDIT_LIMIT, stock: 0 }), sales()).restock).toBe(0);
  });
});

describe('decideShopAction', () => {
  it('turns the chosen kind into a concrete action', () => {
    // Only restocking and carrying on are possible here; a roll of 0 picks the first (restock).
    const s = shop({ money: 100, stock: 2, price: MIN_PRICE });
    expect(decideShopAction(s, sales(), () => 0)).toEqual({ kind: 'restock', amount: affordableRestock(s) });
  });
});

describe('applyShopAction', () => {
  it('restocking adds stock and costs money', () => {
    expect(applyShopAction(shop({ money: 50, stock: 5 }), { kind: 'restock', amount: 10 })).toMatchObject({
      money: 50 - 10 * WHOLESALE_COST,
      stock: 15,
    });
  });

  it('price changes set the new price', () => {
    expect(applyShopAction(shop({ price: 5 }), { kind: 'raise-price', amount: 6 }).price).toBe(6);
    expect(applyShopAction(shop({ price: 5 }), { kind: 'lower-price', amount: 4 }).price).toBe(4);
  });

  it('carrying on changes nothing', () => {
    const s = shop();
    expect(applyShopAction(s, { kind: 'carry-on', amount: 0 })).toBe(s);
  });
});
