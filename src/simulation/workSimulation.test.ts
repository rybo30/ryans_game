import { describe, expect, it } from 'vitest';
import { createMartasMarket, FOOD_MARKET_RULES, tradeOneDay, type FoodMarketState } from './foodMarketSimulation';
import { createPerson } from './people';
import {
  averageProfit,
  easeOffer,
  mostToBid,
  raiseOffer,
  wageToOffer,
  hire,
  hiringLine,
  letGo,
  livingCost,
  maxWage,
  mustLetSomeoneGo,
  offeredWage,
  payLivingCosts,
  rememberProfit,
  reviewStaffForNewOwner,
  wageBill,
  staffRoom,
  wantsToHire,
  WORK_RULES } from './workSimulation';

/** Marta's shop after a week of making `profit` coins a day. */
function shopMaking(profit: number): FoodMarketState {
  let market = createMartasMarket();
  for (let day = 0; day < WORK_RULES.profitDaysRemembered; day++) market = rememberProfit(market, profit);
  return market;
}

describe('living costs', () => {
  it('a roof costs more than sleeping rough', () => {
    const housed = createPerson('Abel Coyle', 'unemployed', 50, 'home');
    expect(livingCost(housed)).toBe(WORK_RULES.livingCost);
    expect(livingCost({ ...housed, homeless: true })).toBe(WORK_RULES.homelessLivingCost);
    expect(WORK_RULES.homelessLivingCost).toBeLessThan(WORK_RULES.livingCost);
  });

  it('are paid from savings each day', () => {
    const paid = payLivingCosts(createPerson('Abel Coyle', 'unemployed', 50, 'home'));
    expect(paid.person.bank).toBe(50 - WORK_RULES.livingCost);
    expect(paid.short).toBe(0);
  });

  it("go unpaid when the money runs out, and savings never go below nothing", () => {
    const paid = payLivingCosts(createPerson('Abel Coyle', 'unemployed', 2, 'home'));
    expect(paid.person.bank).toBe(0);
    expect(paid.short).toBe(WORK_RULES.livingCost - 2);
  });

  it('the minimum wage only just covers living costs', () => {
    expect(WORK_RULES.minimumWage).toBeGreaterThan(WORK_RULES.livingCost);
    // (The minimum wage was kept just above living costs; from 2026-12-07 it is set higher on purpose, so only the ordering is checked.)
  });
});

describe("how the business is doing", () => {
  it(`the owner remembers the last ${WORK_RULES.profitDaysRemembered} days of profit`, () => {
    const n = WORK_RULES.profitDaysRemembered;
    let market = createMartasMarket();
    for (let day = 1; day <= n + 3; day++) market = rememberProfit(market, day);
    const kept = Array.from({ length: n }, (_, i) => i + 4);
    expect(market.profitHistory).toEqual(kept);
    expect(averageProfit(market)).toBe(Math.floor(kept.reduce((a, b) => a + b, 0) / n));
  });

  it('a new shop has no profit to go on', () => {
    expect(averageProfit(createMartasMarket())).toBe(0);
  });

  it('each person in the shop serves a set number of customers a day, the owner included', () => {
    // Customers beyond what the staff can serve are turned away (2026-12-07).
    const stocked = { ...createMartasMarket(), stock: 1000, cash: 1000 };
    const staffed = hire(stocked, 'abel-coyle', WORK_RULES.minimumWage, 1);
    const big = () => 0; // a roll that keeps the day's mood high enough that customers overflow
    const alone = tradeOneDay(stocked, big, 100_000).sales.sold;
    const withHelp = tradeOneDay(staffed, big, 100_000).sales.sold;
    expect(alone).toBe(FOOD_MARKET_RULES.customersPerPersonPerDay);
    expect(withHelp).toBe(2 * FOOD_MARKET_RULES.customersPerPersonPerDay);
  });
});

describe('hiring', () => {
  it('offers the minimum wage, more when business is good, and never more than the most anyone pays', () => {
    expect(offeredWage(-50)).toBe(WORK_RULES.minimumWage);
    expect(offeredWage(hiringLine())).toBe(WORK_RULES.minimumWage);
    expect(offeredWage(hiringLine() + 20)).toBeGreaterThan(WORK_RULES.minimumWage);
    expect(offeredWage(10_000)).toBe(maxWage());
  });

  it('hires once the shop has been making enough money for a week', () => {
    expect(wantsToHire(shopMaking(hiringLine()), 8)).toBe(true);
    expect(wantsToHire(shopMaking(hiringLine() - 1), 8)).toBe(false);
  });

  it("doesn't hire before it can judge how the shop is doing", () => {
    const market = rememberProfit(createMartasMarket(), 100);
    expect(wantsToHire(market, 2)).toBe(false);
  });

  it("doesn't hire when the building is wrecked or there's no room for anyone else", () => {
    const market = shopMaking(100);
    expect(wantsToHire({ ...market, wrecked: true }, 30)).toBe(false);
    let full = market;
    for (let i = 0; i < 2; i++) full = hire(full, `worker-${i}`, WORK_RULES.minimumWage, 1);
    expect(wantsToHire(full, 30, 2)).toBe(false);
    expect(wantsToHire(full, 30, 3)).toBe(true);
  });

  it('bigger shops have room for more workers, from one up to the most a shop can have', () => {
    const tiles = WORK_RULES.floorTilesPerWorker;
    expect(staffRoom({ width: 2, height: 2 })).toBe(1);
    expect(staffRoom({ width: tiles, height: 1 })).toBe(1);
    expect(staffRoom({ width: tiles, height: 2 })).toBe(Math.min(2, WORK_RULES.maxWorkersPerShop));
    expect(staffRoom({ width: 100, height: 100 })).toBe(WORK_RULES.maxWorkersPerShop);
    // A farm stall has room for one; a town shop or a market hall for more.
    expect(staffRoom({ width: 5, height: 3 })).toBe(1);
    expect(staffRoom({ width: 9, height: 5 })).toBeGreaterThan(1);
  });

  it('a second worker is only taken on if the shop still makes enough after paying the first', () => {
    const busy = hire(shopMaking(hiringLine()), 'worker-1', WORK_RULES.minimumWage, 1);
    expect(wantsToHire(busy, 30, 2)).toBe(true);
    const quiet = hire(shopMaking(hiringLine() - 1), 'worker-1', WORK_RULES.minimumWage, 1);
    expect(wantsToHire(quiet, 30, 2)).toBe(false);
  });

  it('never pays below the minimum wage', () => {
    expect(() => hire(createMartasMarket(), 'abel-coyle', WORK_RULES.minimumWage - 1, 1)).toThrow(/minimum wage/);
  });

  it('adds up the wage bill', () => {
    const market = hire(hire(createMartasMarket(), 'a', WORK_RULES.minimumWage, 1), 'b', WORK_RULES.minimumWage, 1);
    expect(wageBill(market)).toBe(2 * WORK_RULES.minimumWage);
  });
});

describe('bidding for workers', () => {
  it('an owner who finds nobody to take on offers a coin more next time, up to what a hand is worth to them', () => {
    const shop = shopMaking(30);
    const usual = offeredWage(30);
    expect(wageToOffer(shop)).toBe(usual);
    const most = mostToBid(shop);
    expect(most).toBe(usual + 30);
    let bidding = shop;
    for (let i = 0; i < 100; i++) bidding = raiseOffer(bidding, most);
    expect(wageToOffer(raiseOffer(shop, most))).toBe(usual + WORK_RULES.bidStepCoins);
    expect(wageToOffer(bidding)).toBe(most);
    // A hand whose day brings in 20 is never offered more than 19.
    expect(mostToBid(shop, WORK_RULES.minimumWage + 8)).toBe(WORK_RULES.minimumWage + 7);
    expect(mostToBid(shop, 2)).toBe(usual);
  });

  it('with plenty looking for work, the offer comes back down to the usual', () => {
    const shop = shopMaking(30);
    const bidding = raiseOffer(raiseOffer(shop, 99), 99);
    expect(wageToOffer(easeOffer(bidding))).toBe(offeredWage(30) + WORK_RULES.bidStepCoins);
    expect(easeOffer(easeOffer(bidding)).wageOffer).toBeUndefined();
    expect(easeOffer(shop)).toBe(shop);
  });

  it('a mine or factory bidding high still hires only while a hand earns more than the offer', () => {
    const shop = { ...shopMaking(30), wageOffer: WORK_RULES.minimumWage + 7 };
    expect(wantsToHire(shop, 100, 5, 1, WORK_RULES.minimumWage + 8)).toBe(true);
    expect(wantsToHire({ ...shop, wageOffer: WORK_RULES.minimumWage + 8 }, 100, 5, 1, WORK_RULES.minimumWage + 8)).toBe(false);
  });
});

describe('letting people go', () => {
  const staffed = (profit: number) => hire(shopMaking(profit), 'abel-coyle', WORK_RULES.minimumWage, 1);

  it('when the shop keeps losing money and the money left would not pay the wages for long', () => {
    expect(mustLetSomeoneGo({ ...staffed(-5), cash: 0 }, 50)).toBe(true);
  });

  it('not while there is plenty of money to fall back on', () => {
    expect(mustLetSomeoneGo({ ...staffed(-5), cash: 0 }, 5000)).toBe(false);
  });

  it('not after a single bad day', () => {
    const market = rememberProfit(staffed(20), -30);
    expect(mustLetSomeoneGo({ ...market, cash: 0 }, 0)).toBe(false);
  });

  it('lets the newest worker go first', () => {
    const market = hire(hire(createMartasMarket(), 'old-hand', WORK_RULES.minimumWage, 1), 'new-hire', WORK_RULES.minimumWage, 20);
    const { market: smaller, worker } = letGo(market);
    expect(worker.personId).toBe('new-hire');
    expect(smaller.workers.map((w) => w.personId)).toEqual(['old-hand']);
  });
});

describe('a new owner', () => {
  it('cuts anyone paid above the minimum wage down to it', () => {
    const market = hire(shopMaking(40), 'abel-coyle', WORK_RULES.minimumWage + 5, 1);
    const { market: after, changes } = reviewStaffForNewOwner(market);
    expect(changes).toEqual([{ personId: 'abel-coyle', change: 'pay-cut', wage: WORK_RULES.minimumWage }]);
    expect(after.workers[0]).toMatchObject({ personId: 'abel-coyle', wage: WORK_RULES.minimumWage, hiredDay: 1 });
  });

  it('leaves someone already on the minimum wage alone', () => {
    const market = hire(shopMaking(40), 'abel-coyle', WORK_RULES.minimumWage, 1);
    expect(reviewStaffForNewOwner(market).changes).toEqual([]);
  });

  it("lets everyone go when the shop hasn't been making enough to pay them", () => {
    const market = hire(shopMaking(-10), 'abel-coyle', WORK_RULES.minimumWage, 1);
    const { market: after, changes } = reviewStaffForNewOwner(market);
    expect(changes).toEqual([{ personId: 'abel-coyle', change: 'fired', wage: WORK_RULES.minimumWage }]);
    expect(after.workers).toEqual([]);
  });
});
