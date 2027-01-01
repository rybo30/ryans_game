import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { attendChance, backingChance, BET_RULES, isFightNight, ladderAfterBout, ladderReach, LADDER_RULES, nextStreak, pairBouts, PIT_RULES, pitSeats, settlePool, stakeFor, stakeProblem, type Bet, type Entrant, staysAfterLosing } from './pitSimulation';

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
    const many = Array.from({ length: 200 }, (_, i) => entrant(`p${i}`, i + 1));
    expect(pairBouts(many)).toHaveLength(PIT_RULES.boutsPerNight);
    expect(pairBouts(many.slice(0, 20))).toHaveLength(10);
    expect(pairBouts([entrant('alone', 5)])).toEqual([]);
  });

  it('makes the stronger creature the favourite, and bets a little of savings', () => {
    expect(backingChance(beast(9), beast(3))).toBeGreaterThan(0.5);
    expect(backingChance(beast(5), beast(5))).toBe(0.5);
    expect(stakeFor(1000, 0)).toBe(150); // (2026-12-08: base share is now 15%.)
    expect(stakeFor(1000, 5)).toBe(750);
    expect(stakeFor(1000, -5)).toBe(14);
    expect(stakeFor(100, 0)).toBe(15);
    expect(stakeFor(12, 0)).toBeNull();
    expect(stakeProblem(100, 9)).toBe('too-small');
    expect(stakeProblem(100, 76)).toBe('too-big');
    expect(stakeProblem(100, 75)).toBeNull();
    expect(stakeFor(1000, 0)).toBe(Math.floor(1000 * BET_RULES.basePercent / 100));
  });

  it('builds a record one result at a time, within the cap, and a loss breaks a winning run', () => {
    let s = 0;
    for (let i = 0; i < 9; i++) s = nextStreak(s, true);
    expect(s).toBe(BET_RULES.maxStreak);
    expect(nextStreak(s, false)).toBe(-1);
    expect(nextStreak(3, false)).toBe(-1);
    expect(nextStreak(-2, false)).toBe(-3);
    expect(nextStreak(-2, true)).toBe(1);
  });

  it('the reckless come to watch more often', () => {
    expect(attendChance(0)).toBeLessThan(attendChance(1));
    expect(attendChance(1)).toBe(PIT_RULES.attendChancePercent * 1.5);
  });

  it('shares the pool among the winner\'s backers after the house cut, and loses no coin', () => {
    const bets: Bet[] = [
      { personId: 'x', side: 'a', amount: 30 },
      { personId: 'y', side: 'a', amount: 10 },
      { personId: 'z', side: 'b', amount: 60 },
    ];
    const pool = settlePool(bets, 'a');
    // Pot 100, the house cut 5 (the default), 95 shared 3:1, rounded down.
    expect(pool.payouts).toEqual({ x: 71, y: 23 });
    expect(pool.house).toBe(6);
    const won = Object.values(pool.payouts).reduce((n, v) => n + v, 0);
    expect(won + pool.house).toBe(100);
  });

  it('gives the stakes back, less the cut, when nobody backed the winner', () => {
    expect(settlePool([{ personId: 'x', side: 'a', amount: 20 }], 'b')).toEqual({ payouts: { x: 19 }, house: 1 });
    expect(settlePool([{ personId: 'x', side: 'a', amount: 60 }, { personId: 'y', side: 'a', amount: 40 }], 'b')).toEqual({ payouts: { x: 57, y: 38 }, house: 5 });
    expect(settlePool([], 'a')).toEqual({ payouts: {}, house: 0 });
  });
});

describe("the fighters' ladder", () => {
  const fresh = { rung: 0, wins: 0, losses: 0 };
  const winAll = (r: { rung: number; wins: number; losses: number }, times: number) => {
    let rec = r;
    for (let i = 0; i < times; i++) rec = ladderAfterBout(rec, true);
    return rec;
  };

  it('raises a fighter one rung after a streak of five wins', () => {
    expect(winAll(fresh, 4)).toEqual({ rung: 0, wins: 4, losses: 0 });
    expect(winAll(fresh, 5)).toEqual({ rung: 1, wins: 0, losses: 0 });
  });

  it('drops a fighter one rung after three losses in a row, and a win breaks the run', () => {
    let rec = { rung: 2, wins: 0, losses: 0 };
    rec = ladderAfterBout(rec, false);
    rec = ladderAfterBout(rec, false);
    expect(rec).toEqual({ rung: 2, wins: 0, losses: 2 });
    rec = ladderAfterBout(rec, true);
    expect(rec).toEqual({ rung: 2, wins: 1, losses: 0 });
    rec = ladderAfterBout(ladderAfterBout(ladderAfterBout(rec, false), false), false);
    expect(rec).toEqual({ rung: 1, wins: 0, losses: 0 });
  });

  it('never goes above the top rung or below the bottom', () => {
    expect(winAll({ rung: LADDER_RULES.topRung, wins: 0, losses: 0 }, 10).rung).toBe(LADDER_RULES.topRung);
    expect(ladderAfterBout({ rung: 0, wins: 0, losses: 2 }, false)).toEqual({ rung: 0, wins: 0, losses: 0 });
  });

  it("widens a fighter's reach on each rung, the last one the whole county", () => {
    expect(ladderReach(0)).toBe(2);
    expect(ladderReach(1)).toBe(5);
    expect(ladderReach(LADDER_RULES.topRung)).toBe(Infinity);
  });
});

describe('pit seats', () => {
  it('gives rural pits 50 seats, city pits 300, and each suburb a fixed size between 100 and 300', () => {
    expect(pitSeats('farmtown', 'rural')).toBe(50);
    expect(pitSeats('anywhere', 'urban')).toBe(300);
    for (const town of ['stonefield', 'crestview', 'millwick', 'larkford']) {
      const seats = pitSeats(town, 'suburban');
      expect(seats).toBeGreaterThanOrEqual(100);
      expect(seats).toBeLessThanOrEqual(300);
      expect(pitSeats(town, 'suburban')).toBe(seats);
    }
  });
});

describe('losing at the pits (the user, 2026-12-31: more champions)', () => {
  it('sends a weak creature back to the wild after two losses in a row, and never a strong one', () => {
    expect(staysAfterLosing({ level: PIT_RULES.leavesBelowLevel - 1, defeats: PIT_RULES.defeatsToLeaveWild - 1 })).toBe(true);
    expect(staysAfterLosing({ level: PIT_RULES.leavesBelowLevel - 1, defeats: PIT_RULES.defeatsToLeaveWild })).toBe(false);
    expect(staysAfterLosing({ level: PIT_RULES.leavesBelowLevel, defeats: 20 })).toBe(true);
    expect(staysAfterLosing({ level: 1 })).toBe(true);
  });
});
