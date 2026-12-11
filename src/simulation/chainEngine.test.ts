import { describe, expect, it } from 'vitest';
import { CHAIN_RULES, FOOD_INDUSTRY, WORK_RULES } from '../config/economy';
import { buildingsIn } from '../world/worldMap';
import { nextPrice, nextWage, priceCeiling, priceFloor, shareUpChain, smoothedHandled, tillPrice, wagePaid, workersNeeded } from './chainEngine';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';

const building = (town: string, kind: string, n = 0) => buildingsIn(town).filter((b) => b.kind === kind)[n].id;
const business = (id: string, kind: FoodMarketState['kind'], buildingId: string) => createFoodMarket(id, 'owner', 3, buildingId, kind);

describe('the food industry', () => {
  it("has shares adding up to 100, the bottom link taking the most, and every link's worker earning the minimum wage", () => {
    expect(FOOD_INDUSTRY.links.reduce((sum, l) => sum + l.sharePercent, 0)).toBe(100);
    expect(Math.max(...FOOD_INDUSTRY.links.map((l) => l.sharePercent))).toBe(FOOD_INDUSTRY.links[0].sharePercent);
    for (const link of FOOD_INDUSTRY.links) {
      expect(((FOOD_INDUSTRY.price * link.sharePercent) / 100) * link.itemsPerWorker).toBeGreaterThanOrEqual(WORK_RULES.minimumWage);
    }
  });
});

describe('prices', () => {
  it('charge whole coins, never below what pays the minimum wage', () => {
    expect(tillPrice(FOOD_INDUSTRY)).toBe(FOOD_INDUSTRY.price);
    expect(tillPrice(FOOD_INDUSTRY, 3.6)).toBe(4);
    expect(tillPrice(FOOD_INDUSTRY, 0.1)).toBe(Math.ceil(priceFloor(FOOD_INDUSTRY)));
  });

  it('rise when a link is short of workers, fall when people are out of work, within the range', () => {
    const p = FOOD_INDUSTRY.price;
    // Up when more than 3% short overall (and people aren't out of work); down otherwise.
    expect(nextPrice(FOOD_INDUSTRY, p, 10, 0)).toBeGreaterThan(p);
    expect(nextPrice(FOOD_INDUSTRY, p, 10, 50)).toBeLessThan(p);
    expect(nextPrice(FOOD_INDUSTRY, p, 0, 0)).toBeLessThan(p);
    expect(nextPrice(FOOD_INDUSTRY, p, 2, 0)).toBeLessThan(p);
    expect(nextPrice(FOOD_INDUSTRY, priceCeiling(FOOD_INDUSTRY), 10, 0)).toBe(priceCeiling(FOOD_INDUSTRY));
    expect(nextPrice(FOOD_INDUSTRY, priceFloor(FOOD_INDUSTRY), 0, 50)).toBe(priceFloor(FOOD_INDUSTRY));
  });
});

describe('wages', () => {
  const day = { short: false, coins: 1000, needed: 2, profit: 100, joblessPercent: 0 };
  it('rise when short of workers and the takings can pay it, up to the most', () => {
    expect(nextWage(10, { ...day, short: true })).toBeGreaterThan(10);
    expect(nextWage(10, { ...day, short: true, coins: 15 })).toBe(10);
  });

  it('fall when losing money, or fully staffed with people out of work, down to the minimum wage', () => {
    expect(nextWage(10, { ...day, profit: -1 })).toBeLessThan(10);
    expect(nextWage(10, { ...day, joblessPercent: 50 })).toBeLessThan(10);
    expect(nextWage(10, day)).toBe(10);
    expect(nextWage(WORK_RULES.minimumWage, { ...day, profit: -1 })).toBe(WORK_RULES.minimumWage);
  });

  it('are paid in whole coins, never below the minimum wage', () => {
    expect(wagePaid(10.4)).toBe(10);
    expect(wagePaid(1)).toBe(WORK_RULES.minimumWage);
  });
});

describe('staffing', () => {
  it('takes one worker for every so many items handled, smoothed over a few days', () => {
    const shop = FOOD_INDUSTRY.links[FOOD_INDUSTRY.links.length - 1];
    // The owner serves the first worker's worth themselves.
    expect(workersNeeded(shop, 0)).toBe(0);
    expect(workersNeeded(shop, shop.itemsPerWorker)).toBe(0);
    expect(workersNeeded(shop, shop.itemsPerWorker + 1)).toBe(1);
    expect(workersNeeded(shop, 2 * shop.itemsPerWorker + 1)).toBe(2);
    expect(smoothedHandled(undefined, 70)).toBe(70);
    expect(smoothedHandled(0, 70)).toBe(70 / CHAIN_RULES.handledDays);
  });
});

describe('sharing takings up the chain', () => {
  // Blackwell, a suburb with a farm and a warehouse but no depot.
  const shopId = 'blackwell-shop-1';
  const markets: Record<string, FoodMarketState> = {
    [shopId]: business(shopId, 'shop', building('blackwell', 'storefront')),
    'blackwell-farm-1': business('blackwell-farm-1', 'farm', building('blackwell', 'farm')),
    'blackwell-warehouse-1': business('blackwell-warehouse-1', 'distributor', building('blackwell', 'warehouse')),
  };

  it('gives each link its share, and leaves a missing link’s share with the till; no coin is made or lost', () => {
    const takes = shareUpChain(FOOD_INDUSTRY, markets, { [shopId]: { coins: 300, items: 100 } });
    expect(takes['blackwell-farm-1']).toEqual({ coins: 120, items: 100 });
    expect(takes['blackwell-warehouse-1']).toEqual({ coins: 60, items: 100 });
    // No depot in Blackwell's county: its 15% stays with the shop, with the shop's own 25%.
    expect(takes[shopId]).toEqual({ coins: 120, items: 100 });
    expect(Object.values(takes).reduce((sum, t) => sum + t.coins, 0)).toBe(300);
  });

  it('splits a link’s share evenly between its businesses, the odd coins to the first', () => {
    const two = { ...markets, 'blackwell-farm-2': business('blackwell-farm-2', 'farm', building('blackwell', 'farm')) };
    const takes = shareUpChain(FOOD_INDUSTRY, two, { [shopId]: { coins: 301, items: 100 } });
    expect(takes['blackwell-farm-1'].coins + takes['blackwell-farm-2'].coins).toBe(120);
    expect(takes['blackwell-farm-1'].items).toBe(50);
    expect(Object.values(takes).reduce((sum, t) => sum + t.coins, 0)).toBe(301);
  });

  it('pays nothing to a wrecked business', () => {
    const wrecked = { ...markets, 'blackwell-farm-1': { ...markets['blackwell-farm-1'], wrecked: true } };
    const takes = shareUpChain(FOOD_INDUSTRY, wrecked, { [shopId]: { coins: 300, items: 100 } });
    expect(takes['blackwell-farm-1']).toBeUndefined();
    expect(takes[shopId].coins).toBe(240);
  });
});
