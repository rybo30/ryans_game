import { describe, expect, it } from 'vitest';
import { BANK_RULES } from './bankSimulation';
import { createMartasMarket, type FoodMarketState } from './foodMarketSimulation';
import {
  askingPrice,
  bestBuy,
  businessReturnPercent,
  businessWorth,
  hasTrackRecord,
  interestPercentPerDay,
  INVEST_RULES,
  lookChance,
  marketRisk,
  requiredReturnPercent,
} from './investmentSimulation';
import { createPerson, HOMES, type PersonState } from './people';
import { MARKET_RULES } from './propertySimulation';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';
import { checkWorld } from './healthChecks';
import { savingsOf } from './bankSimulation';
import { WORK_RULES } from './workSimulation';

const making = (id: string, profit: number, overrides: Partial<FoodMarketState> = {}): FoodMarketState => ({
  ...createMartasMarket(),
  id,
  cash: 0,
  profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(profit),
  ...overrides,
});
const person = (nerve: number, bank = 10_000, overrides: Partial<PersonState> = {}): PersonState => ({
  ...createPerson('Ada Lark', 'shop-owner', bank, HOMES.southHouse, { ambition: 0.5, ruthlessness: 0.5, nerve }),
  ...overrides,
});

describe('what a business is worth', () => {
  it("the market's interest rate is the banks' charge on a loan, spread over its days", () => {
    expect(interestPercentPerDay()).toBe(BANK_RULES.interestPercent / MARKET_RULES.valueDaysOfRent);
  });

  it('the risk premium is the share of businesses losing money, weighed by nerve: the bold require less', () => {
    const markets = [making('a', 10), making('b', -5), making('c', 3), making('d', -1), making('new', 0, { profitHistory: [] })];
    expect(marketRisk(markets)).toBe(0.5);
    expect(marketRisk([])).toBe(0);
    expect(hasTrackRecord(making('bank', 5, { kind: 'bank' }))).toBe(false);
    expect(requiredReturnPercent(person(0.5).traits, 0)).toBe(interestPercentPerDay());
    expect(requiredReturnPercent(person(1).traits, 0.5)).toBeLessThan(requiredReturnPercent(person(0).traits, 0.5));
    expect(requiredReturnPercent(person(0.5).traits, 0.5)).toBeCloseTo(interestPercentPerDay() + 0.5 * INVEST_RULES.riskPremiumPercent);
  });

  it('is its average daily profit over the return required, plus its till; nothing if it loses money', () => {
    expect(businessWorth(making('a', 10, { cash: 40 }), 1)).toBe(1000 + 40);
    expect(businessWorth(making('a', 10), 0.5)).toBe(2000);
    expect(businessWorth(making('a', -3), 1)).toBe(0);
  });

  it('an owner asks their own value plus their attachment, and more if they live above it', () => {
    const shop = making('a', 10);
    const own = businessWorth(shop, businessReturnPercent(person(0.5).traits, 0.2));
    expect(askingPrice(shop, person(0.5), 0.2)).toBe(Math.round((own * (100 + INVEST_RULES.attachmentPercent)) / 100));
    expect(askingPrice(shop, person(0.5, 0, { homeId: shop.buildingId }), 0.2)).toBeGreaterThan(askingPrice(shop, person(0.5), 0.2));
  });
});

describe('buying', () => {
  it('only those with savings to spare look, the ambitious more often; never officers or prisoners', () => {
    expect(lookChance(person(0.5), INVEST_RULES.minInvestorSavings - 1)).toBe(0);
    expect(lookChance(person(0.5), INVEST_RULES.minInvestorSavings)).toBeGreaterThan(0);
    expect(lookChance(person(0.5, 0, { traits: { ambition: 1, ruthlessness: 0, nerve: 0.5 } }), 5000)).toBeGreaterThan(lookChance(person(0.5), 5000));
    expect(lookChance(person(0.5, 0, { role: 'officer' }), 5000)).toBe(0);
    expect(lookChance(person(0.5, 0, { jailedUntil: 9 }), 5000)).toBe(0);
  });

  it('a bold buyer pays a timid owner their asking price, a premium that still leaves the deal worth it to them', () => {
    const risk = 0.3;
    const shops = [making('small', 5, { ownerId: 'timid' }), making('big', 20, { ownerId: 'timid' })];
    const owners: Record<string, PersonState> = { timid: person(0) };
    const deal = bestBuy('bold', person(1), 100_000, shops, (m) => owners[m.ownerId], risk)!;
    expect(deal.marketId).toBe('big');
    expect(deal.price).toBe(askingPrice(shops[1], owners.timid, risk));
    expect(businessWorth(shops[1], businessReturnPercent(person(1).traits, risk))).toBeGreaterThan(deal.price);
    expect(deal.price).toBeGreaterThan(businessWorth(shops[1], businessReturnPercent(owners.timid.traits, risk)));
  });

  it('nobody pays more than a business is worth to them, buys what they own, or spends their last coins', () => {
    const risk = 0.3;
    const shop = making('s', 20, { ownerId: 'owner' });
    expect(bestBuy('x', person(0), 100_000, [shop], () => person(1), risk)).toBeNull(); // A timid buyer, a bold owner.
    expect(bestBuy('owner', person(1), 100_000, [shop], () => person(0), risk)).toBeNull();
    const price = askingPrice(shop, person(0), risk);
    expect(bestBuy('x', person(1), price + INVEST_RULES.keepAfterBuying - 1, [shop], () => person(0), risk)).toBeNull();
    expect(bestBuy('x', person(1), price + INVEST_RULES.keepAfterBuying, [shop], () => person(0), risk)).not.toBeNull();
    expect(bestBuy('x', person(1), 100_000, [{ ...shop, wrecked: true }], () => person(0), risk)).toBeNull();
    expect(bestBuy('x', person(1), 100_000, [making('loss', -2)], () => person(0), risk)).toBeNull();
  });
});

describe('investors in a running world', () => {
  let world: WorldState = createWorldState(1);
  const states = [world];
  const events: WorldEvent[] = [];
  // A year (2026-12-10: towns have far more room to grow, so the rich spend the first months laying streets, and buy businesses later).
  for (let day = 0; day < 365; day++) {
    const ended = endDay(world);
    world = ended.world;
    states.push(world);
    events.push(...ended.events);
  }
  const sales = events.filter((e) => e.type === 'business-bought');

  it('the rich buy going businesses: the buyer owns it the next day, and the seller has the money', () => {
    expect(sales.length).toBeGreaterThan(0);
    for (const sale of sales) {
      if (sale.type !== 'business-bought') continue;
      const before = states[sale.day - 1];
      const after = states[sale.day];
      expect(before.markets[sale.marketId].ownerId).toBe(sale.ownerId);
      expect(sale.buyerId).not.toBe(sale.ownerId);
      if (after.markets[sale.marketId]) expect([sale.buyerId]).toContain(after.markets[sale.marketId].ownerId);
      // They could pay: never in the red after (what they keep back is reckoned against their savings at
      // the time, which include what they took in earlier that day; see the unit tests above).
      // (2026-12-08: a buyer whose business later closes in the red is in debt, and works it off; so they must have stopped owning it.)
      if (after.people[sale.buyerId] && savingsOf(after, sale.buyerId) < 0) expect(Object.values(after.markets).some((m) => m.ownerId === sale.buyerId)).toBe(false);
      if (sale.lostHome && after.people[sale.ownerId]) expect(after.people[sale.ownerId].homeId).not.toBe(before.markets[sale.marketId].buildingId);
    }
    expect(checkWorld(world)).toEqual([]);
  });
});

describe('what a business costs (the user, 2026-12-03)', () => {
  it('one making 30 coins a day goes for 800 to 1,000 coins in a calm market, till and all', () => {
    const shop = making('a', 30, { cash: 100 });
    const price = askingPrice(shop, person(0.5), 0.05);
    expect(price).toBeGreaterThanOrEqual(800);
    expect(price).toBeLessThanOrEqual(1000);
  });
});

