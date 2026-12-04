import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { backingChance, betFor, isFightNight, pairBouts, PIT_RULES, settlePool, type Bet, type Entrant } from './pitSimulation';

const beast = (level: number, health = level): Creature => ({ speciesId: 'dragon', level, attack: level, health });
const entrant = (personId: string, level: number): Entrant => ({ personId, index: 0, creature: beast(level) });

describe('fighting pits', () => {
  it('holds each pit\'s fight night once a week', () => {
    for (const id of ['town-1-pit-1', 'town-2-pit-3', 'x-pit-9']) {
      const nights = Array.from({ length: 70 }, (_, d) => d + 1).filter((d) => isFightNight(id, d));
      expect(nights).toHaveLength(10);
      nights.slice(1).forEach((d, i) => expect(d - nights[i]).toBe(7));
    }
  });

  it('pairs entrants by strength, strongest first, up to the night\'s limit', () => {
    const bouts = pairBouts([entrant('a', 3), entrant('b', 9), entrant('c', 4), entrant('d', 8), entrant('e', 1)]);
    expect(bouts.map(([x, y]) => [x.personId, y.personId])).toEqual([['b', 'd'], ['c', 'a']]);
    const many = Array.from({ length: 20 }, (_, i) => entrant(`p${i}`, i + 1));
    expect(pairBouts(many)).toHaveLength(PIT_RULES.boutsPerNight);
    expect(pairBouts([entrant('alone', 5)])).toEqual([]);
  });

  it('makes the stronger creature the favourite, and bets a little of savings', () => {
    expect(backingChance(beast(9), beast(3))).toBeGreaterThan(0.5);
    expect(backingChance(beast(5), beast(5))).toBe(0.5);
    expect(betFor(0)).toBe(1);
    expect(betFor(500)).toBe(10);
    expect(betFor(1_000_000)).toBe(PIT_RULES.maxBet);
  });

  it('shares the pool among the winner\'s backers after the house cut, and loses no coin', () => {
    const bets: Bet[] = [
      { personId: 'x', side: 'a', amount: 30 },
      { personId: 'y', side: 'a', amount: 10 },
      { personId: 'z', side: 'b', amount: 60 },
    ];
    const pool = settlePool(bets, 'a');
    // Pot 100, the house cut 10, 90 shared 3:1.
    expect(pool.payouts).toEqual({ x: 67, y: 22 });
    expect(pool.house).toBe(11);
    const won = Object.values(pool.payouts).reduce((n, v) => n + v, 0);
    expect(won + pool.house).toBe(100);
  });

  it('keeps the whole pool when nobody backed the winner', () => {
    expect(settlePool([{ personId: 'x', side: 'a', amount: 20 }], 'b')).toEqual({ payouts: {}, house: 20 });
    expect(settlePool([], 'a')).toEqual({ payouts: {}, house: 0 });
  });
});
