import { describe, expect, it } from 'vitest';
import { appealOf, fightStrength, pickCandidate, pickSupervisor, VOTING_RULES, winsFight } from './voting';
import type { PersonState } from './people';

const person = (bank: number, ruthlessness = 0.5): PersonState => ({ name: 'x', role: 'worker', bank, homeless: false, homeId: null, townId: 't', traits: { ambition: 0, ruthlessness, nerve: 0 }, notoriety: 0, jailedUntil: null });

describe('how voters pick', () => {
  it('appeal grows with savings, up to a cap', () => {
    expect(appealOf(person(0))).toBe(1);
    expect(appealOf(person(3000))).toBe(4);
    expect(appealOf(person(10 ** 9))).toBe(1 + VOTING_RULES.appealCapThousands);
    expect(appealOf(person(-50))).toBe(1);
  });

  it('a pick is weighted by appeal: the richer candidate is picked more often', () => {
    const candidates = ['poor', 'rich'];
    const appeal = [1, 9];
    let rich = 0;
    for (let i = 0; i < 1000; i++) if (pickCandidate(candidates, appeal, i / 1000) === 'rich') rich++;
    expect(rich / 1000).toBeCloseTo(0.9, 1);
  });

  it('a roll of 0 picks the first candidate, and the last roll picks the last', () => {
    expect(pickCandidate(['a', 'b', 'c'], [1, 1, 1], 0)).toBe('a');
    expect(pickCandidate(['a', 'b', 'c'], [1, 1, 1], 0.999)).toBe('c');
  });

  it('a stronger voter beats a weaker opponent more often, and equals split evenly', () => {
    let strong = 0;
    let even = 0;
    for (let i = 0; i < 1000; i++) {
      if (winsFight(1.5, 0.5, i / 1000)) strong++;
      if (winsFight(1, 1, i / 1000)) even++;
    }
    expect(strong).toBeGreaterThan(700);
    expect(even / 1000).toBeCloseTo(0.5, 1);
  });

  it('fight strength comes from ruthlessness, between 0.5 and 1.5', () => {
    expect(fightStrength(person(0, 0))).toBe(0.5);
    expect(fightStrength(person(0, 1))).toBe(1.5);
  });
});

describe('who supervises a vote', () => {
  const gang = (id: string, strengths: number[]) => ({ id, memberStrengths: strengths });

  it('nobody does without a bid', () => {
    expect(pickSupervisor([], [gang('g', [1])], 0.5)).toBeNull();
  });

  it('a gang backs its highest bidder, and ignores bids of nothing', () => {
    const bids = [
      { gangId: 'g', candidateId: 'low', amount: 10 },
      { gangId: 'g', candidateId: 'high', amount: 50 },
      { gangId: 'g', candidateId: 'free', amount: 0 },
    ];
    expect(pickSupervisor(bids, [gang('g', [1])], 0.5)).toEqual({ gangId: 'g', candidateId: 'high', amount: 50 });
  });

  it('a bid to a gang with no one in town does nothing', () => {
    expect(pickSupervisor([{ gangId: 'far', candidateId: 'a', amount: 5 }], [gang('g', [1])], 0.5)).toBeNull();
  });

  it('rival gangs fight, and the stronger one (more members) usually wins', () => {
    const bids = [
      { gangId: 'big', candidateId: 'a', amount: 20 },
      { gangId: 'small', candidateId: 'b', amount: 40 },
    ];
    const gangs = [gang('big', [1, 1, 1, 1, 1, 1]), gang('small', [1])];
    let bigWins = 0;
    for (let i = 0; i < 1000; i++) {
      const won = pickSupervisor(bids, gangs, i / 1000)!;
      if (won.gangId === 'big') {
        bigWins++;
        expect(won.candidateId).toBe('a');
        expect(won.amount).toBe(20);
      }
    }
    expect(bigWins / 1000).toBeCloseTo(6 / 7, 1);
  });
});
