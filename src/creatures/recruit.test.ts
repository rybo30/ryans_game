import { describe, expect, it } from 'vitest';
import type { Creature } from './creature';
import { LEGENDARIES } from './creatures';
import { eatChancePercent as chanceFacing, intimidation, willEat as willEatFacing, type Food } from './recruit';

/** A rhino (earth) by default. */
function creature(level: number, health: number, speciesId = 'rhino'): Creature {
  return { speciesId, level, attack: 3, health };
}

/** The chance with a creature of its own level facing it, so nobody is intimidated. */
const eatChancePercent = (c: Creature, food: Food = 'scraps') => chanceFacing(c, food, c.level);
const willEat = (c: Creature, food: Food, random: () => number) => willEatFacing(c, food, c.level, random);

describe('eatChancePercent with store food of another element', () => {
  it('is 10% at full health', () => {
    expect(eatChancePercent(creature(10, 10), 'fire-food')).toBe(10);
  });

  it('is 50% at half health', () => {
    expect(eatChancePercent(creature(10, 5), 'water-food')).toBe(50);
  });

  it('rises as health drops', () => {
    expect(eatChancePercent(creature(20, 15), 'air-food')).toBe(30);
    expect(eatChancePercent(creature(20, 3), 'air-food')).toBe(78);
  });
});

describe('eatChancePercent with food of its own element', () => {
  it('doubles the chance', () => {
    expect(eatChancePercent(creature(10, 10), 'earth-food')).toBe(20);
    expect(eatChancePercent(creature(20, 15), 'earth-food')).toBe(60);
    expect(eatChancePercent(creature(10, 10, 'dragon'), 'fire-food')).toBe(20);
    expect(eatChancePercent(creature(10, 10, 'sharky'), 'water-food')).toBe(20);
  });

  it('stops at 95%', () => {
    expect(eatChancePercent(creature(10, 5), 'earth-food')).toBe(95);
  });
});

describe('eatChancePercent with free scraps', () => {
  it('is half what store food would be', () => {
    expect(eatChancePercent(creature(10, 10))).toBe(5);
    expect(eatChancePercent(creature(10, 5), 'scraps')).toBe(25);
  });
});

describe('eatChancePercent below 3 health', () => {
  it('is always 100%, whatever the level or food', () => {
    expect(eatChancePercent(creature(4, 2))).toBe(100);
    expect(eatChancePercent(creature(50, 2), 'fire-food')).toBe(100);
    expect(eatChancePercent(creature(50, 1), 'earth-food')).toBe(100);
  });

  it('is not automatic at exactly 3 health', () => {
    expect(eatChancePercent(creature(4, 3), 'fire-food')).toBe(30);
  });
});

describe('willEat', () => {
  it('eats when the roll is under the chance', () => {
    const halfHealth = creature(10, 5); // 50% for another element's food
    expect(willEat(halfHealth, 'fire-food', () => 0.49)).toBe(true);
    expect(willEat(halfHealth, 'fire-food', () => 0.5)).toBe(false);
  });

  it('always eats below 3 health', () => {
    expect(willEat(creature(10, 2), 'scraps', () => 0.9999)).toBe(true);
  });
});

describe('intimidation', () => {
  it('makes a much weaker creature eat at full health, even scraps', () => {
    expect(chanceFacing(creature(5, 5), 'scraps', 50)).toBe(100);
    expect(willEatFacing(creature(5, 5), 'scraps', 50, () => 0.9999)).toBe(true);
    expect(chanceFacing(creature(5, 5), 'scraps', 15)).toBe(100);
    expect(chanceFacing(creature(5, 5), 'scraps', 14)).toBeLessThan(100);
  });

  it('rises with the level of the creature facing it', () => {
    expect([10, 15, 20, 25, 30].map((level) => chanceFacing(creature(10, 10), 'fire-food', level))).toEqual([10, 33, 55, 78, 100]);
  });

  it('changes nothing against a creature of its level or lower', () => {
    expect(intimidation(creature(10, 10), 10)).toBe(0);
    expect(chanceFacing(creature(10, 10), 'fire-food', 3)).toBe(10);
  });

  it('never works on a Legendary or a creature with a fixed chance', () => {
    const legendary = LEGENDARIES[0];
    expect(chanceFacing(creature(10, 10, legendary.id), 'special', 99)).toBe(0);
    expect(intimidation(creature(10, 10, legendary.id), 99)).toBe(0);
    expect(chanceFacing({ ...creature(10, 10), catchPercent: 1 }, 'scraps', 99)).toBe(1);
  });
});
