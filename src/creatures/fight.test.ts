import { describe, expect, it } from 'vitest';
import type { Creature } from './creature';
import { fight, strength, teamFight, teamStrength } from './fight';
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

describe('team fights (pit bouts since 2026-12-22)', () => {
  it('goes on until one team has nobody left standing, the winner fighting on hurt', () => {
    const random = new SeededRandom(11);
    const result = teamFight([beast(5), beast(4)], [beast(5, 'dragon'), beast(3, 'sharky'), beast(2, 'cragboar')], () => random.next());
    const losers = result.winner === 'a' ? result.b : result.a;
    const winners = result.winner === 'a' ? result.a : result.b;
    expect(losers).toHaveLength(result.winner === 'a' ? 3 : 2);
    expect(losers.every((c) => c.health === 0)).toBe(true);
    expect(winners.some((c) => c.health > 0)).toBe(true);
  });

  it('skips creatures already down, and a deeper team beats a lone creature of the same level nearly always', () => {
    let deeper = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const random = new SeededRandom(seed);
      const result = teamFight([{ ...beast(9), health: 0 }, beast(6), beast(6), beast(6)], [beast(6)], () => random.next());
      expect(result.a[0].health).toBe(0);
      if (result.winner === 'a') deeper++;
    }
    expect(deeper).toBeGreaterThan(35);
  });

  it('adds up only the standing creatures for strength, and refuses a team with nobody standing', () => {
    expect(teamStrength([beast(5), { ...beast(9), health: 0 }])).toBe(strength(beast(5)));
    expect(() => teamFight([{ ...beast(5), health: 0 }], [beast(5)], Math.random)).toThrow();
  });
});
