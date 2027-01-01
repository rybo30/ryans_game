import { afterEach, describe, expect, it } from 'vitest';
import { savingsOf } from '../simulation/bankSimulation';
import { livingWage, startingWage, tillPrice } from '../simulation/chainEngine';
import { wealthTaxDue } from '../simulation/councilSimulation';
import { checkMoney, checkWorld } from '../simulation/healthChecks';
import { createWorldState, endDay } from '../simulation/world';
import { FOOD_INDUSTRY, HOME_RULES, INDUSTRIES, JOB_PAY, STARTING_SAVINGS, WORK_RULES } from './economy';
import { coinsADay, US_PAY, useEconomy } from './realAmerica';

const sheet = () => JSON.stringify([INDUSTRIES, JOB_PAY, HOME_RULES, WORK_RULES, STARTING_SAVINGS]);
const ORDINARY = sheet();

afterEach(() => useEconomy(undefined));

describe('Real America', () => {
  it('pays real wages, on the same minimum wage, with no living wage', () => {
    expect(startingWage('farm')).toBe(WORK_RULES.minimumWage);
    useEconomy('real-america');
    expect(startingWage('farm')).toBe(coinsADay(US_PAY.farmWorker));
    expect(coinsADay(US_PAY.farmWorker)).toBe(20);
    expect(WORK_RULES.minimumWage).toBe(coinsADay(7.25 * 40 * 52));
    expect(livingWage(3)).toBe(WORK_RULES.minimumWage);
    expect(livingWage(3)).toBeLessThan(3 + HOME_RULES.roofRent);
  });

  it('each worker still brings in more than their pay, in every link of every industry', () => {
    useEconomy('real-america');
    for (const industry of INDUSTRIES) {
      for (const link of industry.links) expect((industry.price * link.sharePercent * link.itemsPerWorker) / 100, `${industry.id} ${link.kind}`).toBeGreaterThan(JOB_PAY[link.kind]!);
    }
    expect(tillPrice(FOOD_INDUSTRY)).toBe(3);
  });

  it('puts every number back for an ordinary game', () => {
    useEconomy('real-america');
    expect(sheet()).not.toBe(ORDINARY);
    useEconomy(undefined);
    expect(sheet()).toBe(ORDINARY);
  });

  it('spreads savings out as unequally as they are, except in Tin Street, and taxes none of it', () => {
    const world = createWorldState(5, { economy: 'real-america' });
    const saved = Object.keys(world.people).filter((id) => world.people[id].townId !== 'tin-street').map((id) => savingsOf(world, id)).sort((a, b) => a - b);
    const middle = saved[Math.floor(saved.length / 2)];
    expect(middle).toBeGreaterThan(500);
    expect(middle).toBeLessThan(1300);
    expect(saved.at(-1)!).toBeGreaterThan(50 * middle);
    const poor = Object.values(world.people).filter((p) => p.townId === 'tin-street' && p.role === 'unemployed').map((p) => p.bank);
    expect(Math.max(...poor)).toBeLessThan(200);
    expect(wealthTaxDue(1_000_000)).toBe(0);
  });

  it('a world remembers its economy, whatever was played in between', () => {
    const america = createWorldState(5, { economy: 'real-america' });
    const ordinary = createWorldState(5);
    expect(startingWage('farm')).toBe(8);
    expect(ordinary.economy).toBeUndefined();
    const day = endDay(america);
    expect(startingWage('farm')).toBe(20);
    expect(day.world.economy).toBe('real-america');
    expect(checkMoney(america, day.world, day.money)).toBeNull();
    expect(checkWorld(day.world)).toEqual([]);
    endDay(ordinary);
    expect(startingWage('farm')).toBe(8);
  });
});
