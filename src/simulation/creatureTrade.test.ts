/** Keeping the creature businesses level (the user, 2026-12-31): stores compete. */
import { describe, expect, it } from 'vitest';
import { storeFor } from './creatureStoreSimulation';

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
