import { describe, expect, it } from 'vitest';
import type { Creature } from './creature';
import { fight, strength } from './fight';
import { SeededRandom } from '../simulation/random';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('creature fights nobody steers', () => {
  it('goes on until one is knocked out, and the winner learns from it', () => {
    const random = new SeededRandom(7);
    const result = fight(beast(5), beast(5, 'dragon'), () => random.next());
    const loser = result.winner === 'a' ? result.b : result.a;
    const winner = result.winner === 'a' ? result.a : result.b;
    expect(loser.health).toBe(0);
    expect(winner.health).toBeGreaterThan(0);
    expect(result.gained).toBeGreaterThanOrEqual(0);
  });

  it('a much stronger creature nearly always wins', () => {
    const random = new SeededRandom(3);
    let wins = 0;
    for (let i = 0; i < 50; i++) if (fight(beast(10), beast(2), () => random.next()).winner === 'a') wins++;
    expect(wins).toBeGreaterThanOrEqual(48);
  });

  it('the winner learns only from the health it took: a level 50 beating a level 4 gets 30% of 4', () => {
    const result = fight(beast(50), beast(4), () => 0);
    expect(result.winner).toBe('a');
    expect(result.gained).toBe(1);
  });

  it('a knocked-out creature cannot fight', () => {
    expect(() => fight({ ...beast(4), health: 0 }, beast(4), Math.random)).toThrow();
  });

  it('strength is level first, then health left', () => {
    expect(strength(beast(5))).toBeGreaterThan(strength(beast(4)));
    expect(strength(beast(5))).toBeGreaterThan(strength({ ...beast(5), health: 2 }));
  });
});
