/** Keeping the creature businesses level (the user, 2026-12-31): stores compete, and breeders are given time. */
import { describe, expect, it } from 'vitest';
import { hasLosingWeek } from './bankruptcy';
import { BREEDER_RULES, createBreeder } from './breederSimulation';
import { createCreatureStore, storeFor } from './creatureStoreSimulation';

describe('creature stores share out a town', () => {
  const people = Array.from({ length: 300 }, (_, i) => `person-${i}`);

  it('sends everyone to the only store, and to none if there are none', () => {
    expect(storeFor('ann', [])).toBeNull();
    for (const id of people) expect(storeFor(id, ['one'])).toBe('one');
  });

  it('splits customers about evenly, each keeping to one store', () => {
    const shops = ['a', 'b', 'c'];
    for (const shop of shops) {
      const customers = people.filter((id) => storeFor(id, shops) === shop).length;
      expect(customers).toBeGreaterThan(70);
      expect(customers).toBeLessThan(130);
    }
    expect(people.every((id) => storeFor(id, shops) === storeFor(id, shops))).toBe(true);
  });
});

describe('a breeder sells now and then', () => {
  const quietWeek = [...Array.from({ length: 22 }, () => -3), 200, ...Array.from({ length: 7 }, () => -3)];

  it('is not closed by a quiet week in a good month, though another business would be', () => {
    expect(quietWeek).toHaveLength(BREEDER_RULES.losingDaysToClose);
    const breeder = { ...createBreeder('b', 'x', 10, 'tin-street/building-26-8'), profitHistory: quietWeek };
    const store = { ...createCreatureStore('s', 'x', 10, 'tin-street/building-26-8'), profitHistory: quietWeek };
    expect(hasLosingWeek(breeder)).toBe(false);
    expect(hasLosingWeek(store)).toBe(true);
  });

  it('closes after a month that made nothing', () => {
    expect(hasLosingWeek({ ...createBreeder('b', 'x', 10, 'tin-street/building-26-8'), profitHistory: Array.from({ length: 30 }, () => -3) })).toBe(true);
  });
});
