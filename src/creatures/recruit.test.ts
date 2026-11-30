import { describe, expect, it } from 'vitest';
import type { Creature } from './creature';
import { eatChancePercent, willEat } from './recruit';

function creature(level: number, health: number): Creature {
  return { speciesId: 'rhino', level, attack: 3, health };
}

describe('eatChancePercent', () => {
  it('is 10% at full health', () => {
    expect(eatChancePercent(creature(10, 10))).toBe(10);
  });

  it('is 50% at half health', () => {
    expect(eatChancePercent(creature(10, 5))).toBe(50);
  });

  it('rises as health drops', () => {
    expect(eatChancePercent(creature(20, 15))).toBe(30);
    expect(eatChancePercent(creature(20, 3))).toBe(78);
  });

  it('is always 100% below 3 health, whatever the level', () => {
    expect(eatChancePercent(creature(4, 2))).toBe(100);
    expect(eatChancePercent(creature(50, 2))).toBe(100);
    expect(eatChancePercent(creature(50, 1))).toBe(100);
  });

  it('is not automatic at exactly 3 health', () => {
    expect(eatChancePercent(creature(4, 3))).toBe(30);
  });
});

describe('willEat', () => {
  it('eats when the roll is under the chance', () => {
    const halfHealth = creature(10, 5); // 50%
    expect(willEat(halfHealth, () => 0.49)).toBe(true);
    expect(willEat(halfHealth, () => 0.5)).toBe(false);
  });

  it('always eats below 3 health', () => {
    expect(willEat(creature(10, 2), () => 0.9999)).toBe(true);
  });
});
