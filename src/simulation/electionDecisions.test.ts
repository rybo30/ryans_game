import { describe, expect, it } from 'vitest';
import { bidAmount, candidateBids, decidesToRun, DECISION_RULES, runChance, strengthsOf } from './electionDecisions';
import { runCouncilElection } from './councilElections';
import { createCouncil } from './councilSimulation';
import type { PersonState } from './people';
import type { PoliticianState } from './politicsSimulation';

const person = (over: Partial<PersonState> & { ruthlessness?: number; ambition?: number } = {}): PersonState => {
  const { ruthlessness = 0.1, ambition = 0, ...rest } = over;
  return { name: 'x', role: 'worker', bank: 1000, homeless: false, homeId: null, townId: 'town', traits: { ambition, ruthlessness, nerve: 0 }, notoriety: 0, jailedUntil: null, ...rest };
};

describe('who runs', () => {
  it('ambition makes a person more likely to stand', () => {
    expect(runChance(person({ ambition: 1 }), 0)).toBeGreaterThan(runChance(person({ ambition: 0 }), 0));
  });

  it('people with less than the town median savings, and gang members and police, are likelier to stand', () => {
    const rich = person({ bank: 5000 });
    const poor = person({ bank: 10 });
    expect(runChance(poor, 1000)).toBeCloseTo(runChance(rich, 1000) * DECISION_RULES.poorRunFactor, 10);
    const gangster = person({ role: 'gang-member', bank: 5000 });
    expect(runChance(gangster, 1000)).toBeCloseTo(runChance(rich, 1000) * DECISION_RULES.wayOutRunFactor, 10);
  });

  it('a roll decides it: the chance is what comes out over many rolls', () => {
    const gangPoor = person({ role: 'gang-member', bank: 0 });
    const chance = runChance(gangPoor, 1000);
    let stood = 0;
    for (let i = 0; i < 10000; i++) if (decidesToRun(gangPoor, 1000, i / 10000)) stood++;
    expect(stood / 10000).toBeCloseTo(chance, 2);
  });
});

describe('who bribes', () => {
  const strong = { id: 'strong', memberStrengths: [1, 1, 1, 1] };
  const weak = { id: 'weak', memberStrengths: [1] };

  it('a bid is a share of savings, bigger for the ruthless, and never more than they have', () => {
    expect(bidAmount(person({ bank: 1000, ruthlessness: 0 }))).toBe(100);
    expect(bidAmount(person({ bank: 1000, ruthlessness: 1 }))).toBe(400);
    expect(bidAmount(person({ bank: 0, ruthlessness: 1 }))).toBe(0);
  });

  it('a ruthless candidate with savings bids to the strongest gang in town', () => {
    const people = { boss: person({ ruthlessness: 0.9, bank: 1000 }) };
    expect(candidateBids(['boss'], people, [weak, strong], () => false)).toEqual([{ gangId: 'strong', candidateId: 'boss', amount: bidAmount(people.boss) }]);
  });

  it('timid candidates, the poor, and the player do not bid; with no gang in town, nobody does', () => {
    const people = {
      timid: person({ ruthlessness: 0.1, bank: 1000 }),
      broke: person({ ruthlessness: 0.9, bank: 50 }),
      me: person({ ruthlessness: 0.9, bank: 1000 }),
      boss: person({ ruthlessness: 0.9, bank: 1000 }),
    };
    expect(candidateBids(['timid', 'broke', 'me'], people, [strong], (id) => id === 'me')).toEqual([]);
    expect(candidateBids(['boss'], people, [], () => false)).toEqual([]);
  });

  it('strengths come from each member', () => {
    expect(strengthsOf(['a'], { a: person({ ruthlessness: 1 }) })).toEqual([1.5]);
  });
});

describe('the decisions in a running election', () => {
  const RUNS = Array.from({ length: 30 }, (_, i) => i + 1);
  function town(bossRuthless: number) {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 20; i++) people[`v${String(i).padStart(2, '0')}`] = person({ role: 'worker', bank: 200 });
    people.boss = person({ role: 'politician', ruthlessness: bossRuthless, bank: 2000 });
    people.g1 = person({ role: 'gang-member', bank: 10 });
    people.g2 = person({ role: 'gang-member', bank: 10 });
    const politicians: Record<string, PoliticianState> = { boss: { id: 'boss', offers: {} } };
    const gangs = { crew: { id: 'crew', name: 'The Crew', bank: 50, memberIds: ['g1', 'g2'], homeId: null, lastProvided: { g1: 1, g2: 1 }, rackets: {} } };
    return { people, politicians, gangs };
  }
  const run = (seed: number, t: ReturnType<typeof town>, extra: Partial<Parameters<typeof runCouncilElection>[0]> = {}) =>
    runCouncilElection({ townId: 'town', day: 50, seed, people: t.people, politicians: t.politicians, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs: t.gangs, officers: {}, ...extra });

  it('a ruthless councillor with savings buys the gang without anyone asking for it', () => {
    const t = town(0.9);
    const bought = RUNS.filter((seed) => run(seed, t).result.supervisor?.candidateId === 'boss');
    expect(bought.length).toBe(RUNS.length);
    const r = run(1, t);
    expect(r.people.boss.bank).toBe(2000 - bidAmount(t.people.boss));
  });

  it('a timid councillor does not', () => {
    const t = town(0.1);
    for (const seed of RUNS) expect(run(seed, t).result.supervisor).toBeNull();
  });

  it('the player stands only when they choose to, and their bids are used', () => {
    const t = town(0.1);
    t.people.me = person({ role: 'unemployed', bank: 5000 });
    expect(run(1, t).result.candidates).not.toContain('me');
    const chose = run(1, t, { playerStands: ['me'], bids: [{ gangId: 'crew', candidateId: 'me', amount: 300 }] });
    expect(chose.result.candidates).toContain('me');
    expect(chose.result.supervisor).toEqual({ gangId: 'crew', candidateId: 'me', amount: 300 });
    expect(chose.people.me.bank).toBe(4700);
  });
});
