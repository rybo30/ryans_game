/** Owners shop by their ratings, and for every creature they have (the user, 2026-12-31). */
import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { SeededRandom } from './random';
import { pitHelpFor, shopForCreatures, shoppingChances } from './ownerShopping';
import { AVERAGE_TRAITS, type Traits } from './people';

const beast = (health: number, level = 10): Creature => ({ speciesId: 'rhino', level, attack: level, health });
const traits = (t: Partial<Traits>): Traits => ({ ...AVERAGE_TRAITS, ...t });
/** What an owner spends over many days on creatures like these. */
const spent = (creatures: Creature[], t: Traits): number => {
  const random = new SeededRandom(7);
  return Array.from({ length: 2000 }, () => shopForCreatures(creatures, t, 900, () => random.next()).paid).reduce((a, b) => a + b, 0);
};

describe('what creature owners buy', () => {
  it('no medicine for a healthy creature, whoever they are', () => {
    expect(shopForCreatures([beast(10)], traits({ ambition: 1, nerve: 0 }), 900, () => 0).paid).toBe(1);
  });

  it('the least that heals a hurt one fully, and a revive: a full one for a strong creature', () => {
    const { creatures, paid } = shopForCreatures([beast(6), beast(1), beast(2, 30), beast(0), beast(0, 30)], AVERAGE_TRAITS, 900, () => 0);
    expect(creatures.map((c) => c.health)).toEqual([10, 10, 30, 5, 30]);
    expect(paid).toBe(5 + 12 + 20 + 25 + 50 + 5);
  });

  it('only what is a small enough share of their savings: the best they can spare, or nothing', () => {
    expect(shopForCreatures([beast(2, 30)], AVERAGE_TRAITS, 70, () => 0).creatures[0].health).toBe(17);
    expect(shopForCreatures([beast(2, 30), beast(0)], AVERAGE_TRAITS, 20, () => 0).creatures.map((c) => c.health)).toEqual([2, 0]);
  });

  it('a treat for the strongest one it still works on, from the ambitious with plenty', () => {
    const team = [beast(10), beast(40, 40), beast(50, 50)];
    const after = (ambition: number, money: number) => shopForCreatures(team, traits({ ambition }), money, () => 0).creatures.map((c) => c.exp ?? 0);
    expect(after(1, 1000)).toEqual([0, 10, 0]);
    expect(after(1, 900)).toEqual([0, 0, 0]);
    expect(after(0, 1000)).toEqual([0, 0, 0]);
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

  it('fighters with plenty take something before a bout: the sauce if they need it', () => {
    const fire: Creature = { speciesId: 'dragon', level: 10, attack: 10, health: 10 };
    const water: Creature = { speciesId: 'sharky', level: 10, attack: 10, health: 10 };
    const keen = traits({ ambition: 1 });
    expect(pitHelpFor(fire, water, keen, 1000, () => 0)).toBe('special-sauce');
    expect(pitHelpFor(beast(10), beast(10), keen, 1000, () => 0)).toBe('shuffle-truffle');
    expect(pitHelpFor(fire, water, keen, 400, () => 0)).toBeNull();
    expect(pitHelpFor(fire, water, traits({ ambition: 0 }), 1000, () => 0)).toBeNull();
  });

  it('never more than they have', () => {
    for (const money of [-5, 0, 1, 4, 7]) {
      const { paid } = shopForCreatures([beast(0), beast(3), beast(10)], AVERAGE_TRAITS, money, () => 0);
      expect(paid).toBeGreaterThanOrEqual(0);
      expect(paid).toBeLessThanOrEqual(Math.max(0, money));
    }
  });
});
