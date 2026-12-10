import { describe, expect, it } from 'vitest';
import { createPerson } from './people';
import { spendToday, SPENDING_RULES, wantsToday } from './spending';
import { foodCost } from './workSimulation';
import { createWorldState } from './world';

const traits = { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 };
const person = (bank: number) => createPerson('Test Person', 'worker', bank, null, traits, 'tin-street');

describe('spending in the new economy', () => {
  it('spends nothing on wants below the cushion, and a share of everything above it', () => {
    expect(wantsToday(SPENDING_RULES.cushion)).toBe(0);
    expect(wantsToday(SPENDING_RULES.cushion + 500)).toBe(Math.floor((500 * SPENDING_RULES.wantsPercentOfSavings) / 100));
  });

  it('counts the bank accounts too, so the rich spend the most', () => {
    const p = person(50);
    expect(spendToday(p, 50)).toBe(foodCost(p));
    expect(spendToday(p, 50 + 10_000)).toBeGreaterThan(spendToday(p, 50 + 1_000));
  });

  it('never spends more than someone has, and spends only the needs for the player', () => {
    expect(spendToday(person(1), 1)).toBe(1);
    expect(spendToday(person(5000), 5000, true)).toBe(foodCost(person(5000)));
  });

  it('every new game is on the new economy', () => {
    expect(createWorldState(1).economy).toBe(2);
  });
});
