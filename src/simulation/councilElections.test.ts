import { describe, expect, it } from 'vitest';
import { countVotes, seatsFor, ELECTION_RULES } from './elections';
import { electionSeed, runCouncilElection } from './councilElections';
import { createCouncil, DEFAULT_POLICIES, enactPolicies, POLICY_OPTIONS, policiesOf } from './councilSimulation';
import type { PersonState } from './people';
import type { PoliticianState } from './politicsSimulation';

function person(townId: string, role: PersonState['role'] = 'worker', ambition = 0.5): PersonState {
  return { name: 'x', role, bank: 100, homeless: false, homeId: null, townId, traits: { ambition, ruthlessness: 0.1, nerve: 0.1 }, notoriety: 0, jailedUntil: null };
}

describe('counting votes', () => {
  it('the most votes win the seats, and the top vote-getter is mayor', () => {
    const ballots = ['a', 'b', 'b', 'c', 'b', 'a'];
    const { winners, mayor } = countVotes(ballots, ['a', 'b', 'c'], 2);
    expect(winners).toEqual(['b', 'a']);
    expect(mayor).toBe('b');
  });

  it('a candidate with no votes never wins, however many seats there are', () => {
    expect(countVotes(['a'], ['a', 'b', 'c'], 3).winners).toEqual(['a']);
  });

  it('ties go to the name that comes first, and nobody wins if nobody voted', () => {
    expect(countVotes(['b', 'a'], ['a', 'b'], 1).mayor).toBe('a');
    expect(countVotes([], ['a', 'b'], 2)).toMatchObject({ winners: [], mayor: null });
  });
});

describe('council seats', () => {
  it('one seat for every 12 buildings, and always at least one (the mayor)', () => {
    expect(ELECTION_RULES.buildingsPerSeat).toBe(12);
    expect(seatsFor(0)).toBe(1);
    expect(seatsFor(11)).toBe(1);
    expect(seatsFor(12)).toBe(1);
    expect(seatsFor(24)).toBe(2);
  });
});

describe('council policies', () => {
  it('a new council has the default policies', () => {
    expect(policiesOf(createCouncil())).toEqual(DEFAULT_POLICIES);
    expect(Object.keys(POLICY_OPTIONS)).toHaveLength(3);
    for (const key of Object.keys(DEFAULT_POLICIES) as (keyof typeof DEFAULT_POLICIES)[]) {
      expect(POLICY_OPTIONS[key]).toContain(DEFAULT_POLICIES[key]);
    }
  });

  it('enacting a platform sets only the policies it asks for, and only to their options', () => {
    const council = enactPolicies(createCouncil(), { salesTaxPerItem: 3, residentsPerJob: 7 });
    expect(policiesOf(council)).toEqual({ ...DEFAULT_POLICIES, salesTaxPerItem: 3 });
  });
});

describe('running a town election', () => {
  it('the councillors stand again, nominees join them, and whoever is voted out loses the office', () => {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 40; i++) people[`p${String(i).padStart(2, '0')}`] = person('town', 'worker', 1);
    people['councillor-a'] = person('town', 'politician');
    people['councillor-b'] = person('town', 'politician');
    people['shopkeeper'] = { ...person('town', 'politician'), role: 'politician' };
    const politicians: Record<string, PoliticianState> = {
      'councillor-a': { id: 'councillor-a', offers: {} },
      'councillor-b': { id: 'councillor-b', offers: {} },
      shopkeeper: { id: 'shopkeeper', offers: {} },
    };
    const run = runCouncilElection({
      townId: 'town',
      day: 50,
      seed: electionSeed(1, 50, 'town'),
      people,
      politicians,
      council: createCouncil(),
      buildings: 12,
      ownsBusiness: (id) => id === 'shopkeeper',
      markets: {},
    });
    const { result } = run;
    expect(result.electors).toBe(Object.keys(people).length);
    expect(result.candidates).toEqual(expect.arrayContaining(['councillor-a', 'councillor-b', 'shopkeeper']));
    expect(result.winners).toHaveLength(1);
    expect(result.mayor).toBe(result.winners[0]);
    // Everyone who held office and didn't win it is out of the politicians.
    for (const id of ['councillor-a', 'councillor-b', 'shopkeeper']) {
      expect(id in run.politicians).toBe(result.winners.includes(id));
      if (!result.winners.includes(id)) expect(result.unseated).toContain(id);
    }
    expect(run.council.councillors).toEqual(result.winners);
    expect(run.council.mayor).toBe(result.mayor);
    // The ousted keep their shop, or go back to being unemployed.
    for (const id of result.unseated) expect(run.people[id].role).toBe(id === 'shopkeeper' ? 'shop-owner' : 'unemployed');
  });

  it('a town with nobody to vote for keeps its council as it was', () => {
    const run = runCouncilElection({
      townId: 'empty',
      day: 1,
      seed: 3,
      people: {},
      politicians: {},
      council: { ...createCouncil(), councillors: ['old'], mayor: 'old' },
      buildings: 3,
      ownsBusiness: () => false,
      markets: {},
    });
    expect(run.result.winners).toEqual([]);
    expect(run.council.mayor).toBe('old');
  });

  it('gives the same result for the same seed', () => {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 20; i++) people[`q${i}`] = person('t', 'worker', 0.9);
    const input = { townId: 't', day: 3, people, politicians: {}, council: createCouncil(), buildings: 30, ownsBusiness: () => false, markets: {} };
    expect(runCouncilElection({ ...input, seed: 42 }).result).toEqual(runCouncilElection({ ...input, seed: 42 }).result);
  });
});
