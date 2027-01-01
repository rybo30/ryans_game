/** Owners shop by their ratings, and for every creature they have (the user, 2026-12-31). */
import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { SeededRandom } from './random';
import { shopForCreatures, shoppingChances } from './ownerShopping';
import { AVERAGE_TRAITS, type Traits } from './people';

const beast = (health: number): Creature => ({ speciesId: 'rhino', level: 10, attack: 10, health });
const traits = (t: Partial<Traits>): Traits => ({ ...AVERAGE_TRAITS, ...t });
/** What an owner spends over many days on creatures like these. */
const spent = (creatures: Creature[], t: Traits): number => {
  const random = new SeededRandom(7);
  return Array.from({ length: 2000 }, () => shopForCreatures(creatures, t, 1000, () => random.next()).paid).reduce((a, b) => a + b, 0);
};

describe('what creature owners buy', () => {
  it('no medicine for a healthy creature, whoever they are', () => {
    expect(shopForCreatures([beast(10)], traits({ ambition: 1, nerve: 0 }), 1000, () => 0).paid).toBe(1);
  });

  it('medicine heals a hurt one, and a revive brings back half', () => {
    const { creatures, paid } = shopForCreatures([beast(3), beast(0)], AVERAGE_TRAITS, 1000, () => 0);
    expect(creatures.map((c) => c.health)).toEqual([10, 5]);
    expect(paid).toBe(3 + 5 + 2);
  });

  it('goes by their ratings: the ambitious feed more, the bold and the ruthless put off healing', () => {
    expect(spent([beast(10)], traits({ ambition: 0.9 }))).toBeGreaterThan(1.3 * spent([beast(10)], traits({ ambition: 0.1 })));
    expect(spent([beast(3)], traits({ nerve: 0.1 }))).toBeGreaterThan(1.3 * spent([beast(3)], traits({ nerve: 0.9 })));
    expect(spent([beast(0)], traits({ ruthlessness: 0.1 }))).toBeGreaterThan(1.3 * spent([beast(0)], traits({ ruthlessness: 0.9 })));
    for (const chance of Object.values(shoppingChances(traits({ ambition: 0, nerve: 1, ruthlessness: 1 })))) expect(chance).toBeGreaterThan(0);
  });

  it('more creatures, more shopping', () => {
    const one = spent([beast(10)], AVERAGE_TRAITS);
    const six = spent(Array.from({ length: 6 }, () => beast(10)), AVERAGE_TRAITS);
    expect(six / one).toBeGreaterThan(5.5);
    expect(six / one).toBeLessThan(6.5);
  });

  it('never more than they have', () => {
    for (const money of [-5, 0, 1, 4, 7]) {
      const { paid } = shopForCreatures([beast(0), beast(3), beast(10)], AVERAGE_TRAITS, money, () => 0);
      expect(paid).toBeGreaterThanOrEqual(0);
      expect(paid).toBeLessThanOrEqual(Math.max(0, money));
    }
  });
});
