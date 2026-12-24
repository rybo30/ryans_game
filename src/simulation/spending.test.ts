import { describe, expect, it } from 'vitest';
import { createPerson } from './people';
import { routeToShops, spendToday, SPENDING_RULES, wantsAt, wantsShare, wantsToday } from './spending';
import { createFoodMarket } from './foodMarketSimulation';
import { buildingsIn } from '../world/worldMap';
import { WORK_RULES } from './workSimulation';

const traits = { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 };
const person = (bank: number) => createPerson('Test Person', 'worker', bank, null, traits, 'tin-street');

describe('spending in the new economy', () => {
  it('spends nothing on wants below the cushion, and a share of everything above it', () => {
    expect(wantsToday(SPENDING_RULES.cushion)).toBe(0);
    expect(wantsToday(SPENDING_RULES.cushion + 500)).toBe(Math.floor((500 * SPENDING_RULES.wantsPercentOfSavings) / 100));
  });

  it('counts the bank accounts too, so the rich spend the most', () => {
    const p = person(50);
    expect(spendToday(p, 50)).toBe(WORK_RULES.foodCost);
    expect(spendToday(p, 50 + 10_000)).toBeGreaterThan(spendToday(p, 50 + 1_000));
  });

  it('never spends more than someone has, and spends only the needs for the player', () => {
    expect(spendToday(person(1), 1)).toBe(1);
    expect(spendToday(person(5000), 5000, true, 4)).toBe(4);
  });

  it("sends a town's food money to the nearest town with an open shop, and leaves a town with one alone", () => {
    const front = (town: string) => buildingsIn(town).find((b) => b.kind === 'storefront')!.id;
    const markets = { s: createFoodMarket('s', 'o', 3, front('crestview')) };
    const routed = routeToShops({ 'tin-street': 50, crestview: 20 }, markets, ['tin-street', 'crestview']);
    expect(routed).toEqual({ 'tin-street': 0, crestview: 70 });
    const wrecked = { s: { ...markets.s, wrecked: true } };
    expect(routeToShops({ 'tin-street': 50 }, wrecked, ['tin-street', 'crestview'])).toEqual({ 'tin-street': 50 });
  });
});

describe('sharing wants between industries (the user, 2026-12-10)', () => {
  it('food takes 40%, jewellery and clothing 20% each, taverns and barbers 10%', () => {
    expect(wantsShare('luxury')).toBe(15);
    expect(wantsShare('clothing')).toBe(15);
    expect(wantsShare('tavern')).toBe(10);
    expect(wantsShare('barber')).toBe(10);
    expect(wantsShare('food')).toBe(30);
    expect(wantsShare('furniture') + wantsShare('news') + wantsShare('coffee')).toBe(20);
    expect(wantsAt('luxury', 1100)).toBe((wantsToday(1100) * 15) / 100);
  });
});
