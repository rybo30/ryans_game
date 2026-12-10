import { WORK_RULES } from '../config/economy';
import { describe, expect, it } from 'vitest';
import { countVotes, seatsFor, ELECTION_RULES } from './elections';
import { electionSeed, runCouncilElection } from './councilElections';
import { createCouncil, DEFAULT_POLICIES, enactPolicies, isPolicyValue, policiesOf } from './councilSimulation';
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
    expect(Object.keys(DEFAULT_POLICIES).sort()).toEqual(['allowancePerDay', 'freeHealthcare', 'salesTaxPercent']);
    expect(DEFAULT_POLICIES.allowancePerDay).toBe(WORK_RULES.foodCost + 2); // food plus 2 coins (2026-12-09; set in config/economy.ts)
    expect(isPolicyValue('salesTaxPercent', DEFAULT_POLICIES.salesTaxPercent)).toBe(true);
    expect(isPolicyValue('allowancePerDay', DEFAULT_POLICIES.allowancePerDay)).toBe(true);
  });

  it('only whole numbers in range are legal for the number policies, and yes or no for healthcare', () => {
    expect(isPolicyValue('salesTaxPercent', 1)).toBe(true);
    expect(isPolicyValue('salesTaxPercent', 10)).toBe(true);
    expect(isPolicyValue('salesTaxPercent', 0)).toBe(false);
    expect(isPolicyValue('salesTaxPercent', 11)).toBe(false);
    expect(isPolicyValue('salesTaxPercent', 2.5)).toBe(false);
    expect(isPolicyValue('allowancePerDay', 0)).toBe(true);
    expect(isPolicyValue('allowancePerDay', 20)).toBe(true);
    expect(isPolicyValue('allowancePerDay', 21)).toBe(false);
    expect(isPolicyValue('freeHealthcare', true)).toBe(true);
    expect(isPolicyValue('freeHealthcare', 'yes')).toBe(false);
  });

  it('enacting a platform sets only the policies it asks for, and only to their options', () => {
    const council = enactPolicies(createCouncil(), { salesTaxPercent: 3, allowancePerDay: 11, freeHealthcare: true });
    expect(policiesOf(council)).toEqual({ ...DEFAULT_POLICIES, salesTaxPercent: 3, allowancePerDay: 11, freeHealthcare: true });
    const refused = enactPolicies(createCouncil(), { salesTaxPercent: 12, allowancePerDay: 21 });
    expect(policiesOf(refused)).toEqual(DEFAULT_POLICIES);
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
      markets: {}, gangs: {}, officers: {},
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

  it('an officer in a town with no other officer never stands', () => {
    const people: Record<string, PersonState> = { cop: person('town', 'officer', 1) };
    for (let i = 0; i < 40; i++) people[`v${String(i).padStart(2, '0')}`] = person('town', 'worker', 1);
    for (let seed = 1; seed <= 200; seed++) {
      const run = runCouncilElection({ townId: 'town', day: 50, seed, people, politicians: {}, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs: {}, officers: { cop: { id: 'cop', beats: {} } } });
      expect(run.result.candidates).not.toContain('cop');
    }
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
      markets: {}, gangs: {}, officers: {},
    });
    expect(run.result.winners).toEqual([]);
    expect(run.council.mayor).toBe('old');
  });

  it('gives the same result for the same seed', () => {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 20; i++) people[`q${i}`] = person('t', 'worker', 0.9);
    const input = { townId: 't', day: 3, people, politicians: {}, council: createCouncil(), buildings: 30, ownsBusiness: () => false, markets: {}, gangs: {}, officers: {} };
    expect(runCouncilElection({ ...input, seed: 42 }).result).toEqual(runCouncilElection({ ...input, seed: 42 }).result);
  });
});

describe('gang members and police who win leave their posts', () => {
  const RUNS = Array.from({ length: 400 }, (_, i) => i + 1);

  function town(gangMembers: string[], officer: string | null) {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 40; i++) people[`v${String(i).padStart(2, '0')}`] = person('town', 'worker', 1);
    for (const id of gangMembers) people[id] = person('town', 'gang-member', 1);
    if (officer) people[officer] = person('town', 'officer', 1);
    return people;
  }

  it('a gang member who wins leaves the gang, and the gang carries on without them', () => {
    const people = town(['gangster', 'gangster-2'], null);
    const gangs = { crew: { id: 'crew', name: 'The Crew', bank: 50, memberIds: ['gangster', 'gangster-2'], homeId: null, lastProvided: { gangster: 1, 'gangster-2': 1 }, rackets: {} } };
    let found = 0;
    for (const seed of RUNS) {
      const run = runCouncilElection({ townId: 'town', day: 50, seed, people, politicians: {}, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs, officers: {} });
      if (!run.result.leftGangs.includes('gangster')) continue;
      found++;
      expect(run.result.winners).toContain('gangster');
      expect(run.people.gangster.role).toBe('politician');
      expect(run.gangs.crew.memberIds).toEqual(['gangster-2']);
      expect(run.gangs.crew.lastProvided).toEqual({ 'gangster-2': 1 });
      expect(run.politicians.gangster).toBeDefined();
    }
    expect(found).toBeGreaterThan(0); // The case really comes up in these elections.
  });

  it('a gang with one member: when that member wins, the gang breaks up and its kitty is theirs', () => {
    const people = town(['solo'], null);
    const gangs = { lone: { id: 'lone', name: 'The Lone Wolves', bank: 30, memberIds: ['solo'], homeId: null, lastProvided: { solo: 1 }, rackets: {} } };
    let found = 0;
    for (const seed of RUNS) {
      const run = runCouncilElection({ townId: 'town', day: 50, seed, people, politicians: {}, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs, officers: {} });
      if (!run.result.leftGangs.includes('solo')) continue;
      found++;
      expect(run.gangs.lone).toBeUndefined();
      expect(run.people.solo.bank).toBe(people.solo.bank + 30);
    }
    expect(found).toBeGreaterThan(0);
  });

  it('a police officer who wins leaves the force, and the officer record goes with them', () => {
    const people = town([], 'cop');
    people['cop-2'] = person('town', 'officer', 1);
    let found = 0;
    for (const seed of RUNS) {
      const officers = { cop: { id: 'cop', beats: {} }, 'cop-2': { id: 'cop-2', beats: {} } };
      const run = runCouncilElection({ townId: 'town', day: 50, seed, people, politicians: {}, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs: {}, officers });
      if (!run.result.leftForce.includes('cop')) continue;
      found++;
      expect(run.officers.cop).toBeUndefined();
      expect(run.people.cop.role).toBe('politician');
      expect(run.officers['cop-2']).toBeDefined(); // Another officer stays on the beat.
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('bribed votes', () => {
  const RUNS = Array.from({ length: 60 }, (_, i) => i + 1);

  /** A town: 30 voters, a gang of four in it, and councillors 'boss' and 'rival' who both have 500 coins. */
  function bribeTown(bossBank = 500) {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 30; i++) people[`v${String(i).padStart(2, '0')}`] = person('town', 'worker', 0);
    for (const id of ['g1', 'g2', 'g3', 'g4']) people[id] = person('town', 'gang-member', 0);
    people.boss = { ...person('town', 'politician', 0), bank: bossBank };
    people.rival = { ...person('town', 'politician', 0), bank: 500 };
    const politicians: Record<string, PoliticianState> = { boss: { id: 'boss', offers: {} }, rival: { id: 'rival', offers: {} } };
    const gangs = { crew: { id: 'crew', name: 'The Crew', bank: 50, memberIds: ['g1', 'g2', 'g3', 'g4'], homeId: null, lastProvided: { g1: 1, g2: 1, g3: 1, g4: 1 }, rackets: {} } };
    return { people, politicians, gangs };
  }
  const run = (seed: number, town: ReturnType<typeof bribeTown>, bids?: { gangId: string; candidateId: string; amount: number }[]) =>
    runCouncilElection({ townId: 'town', day: 50, seed, people: town.people, politicians: town.politicians, council: createCouncil(), buildings: 12, ownsBusiness: () => false, markets: {}, gangs: town.gangs, officers: {}, bids });

  it('the gang supervises the vote, is paid its bid by the candidate, and no money is made or lost', () => {
    const town = bribeTown();
    const moneyBefore = Object.values(town.people).reduce((s, p) => s + p.bank, 0) + town.gangs.crew.bank;
    const bids = [{ gangId: 'crew', candidateId: 'boss', amount: 100 }];
    for (const seed of RUNS) {
      const r = run(seed, town, bids);
      expect(r.result.supervisor).toEqual({ gangId: 'crew', candidateId: 'boss', amount: 100 });
      expect(r.people.boss.bank).toBe(400);
      expect(r.gangs.crew.bank).toBe(150);
      const moneyAfter = Object.values(r.people).reduce((s, p) => s + p.bank, 0) + Object.values(r.gangs).reduce((s, g) => s + g.bank, 0);
      expect(moneyAfter).toBe(moneyBefore);
    }
  });

  it('a bid the candidate cannot pay is ignored: no supervisor, and nothing changes hands', () => {
    const town = bribeTown(50);
    const r = run(1, town, [{ gangId: 'crew', candidateId: 'boss', amount: 100 }]);
    expect(r.result.supervisor).toBeNull();
    expect(r.gangs.crew.bank).toBe(50);
    expect(r.people.boss.bank).toBe(50);
  });

  it('a supervised vote leans to the candidate the gang backs: they win far more often than without the bribe', () => {
    const town = bribeTown();
    const bids = [{ gangId: 'crew', candidateId: 'boss', amount: 100 }];
    const winsOf = (bidsIn?: typeof bids) => RUNS.filter((seed) => run(seed, town, bidsIn).result.winners.includes('boss')).length / RUNS.length;
    const bought = winsOf(bids);
    const free = winsOf();
    expect(bought).toBeGreaterThanOrEqual(0.8);
    expect(bought).toBeGreaterThan(free);
    // Each member fights at most one voter, so at most four voters are made to back the briber.
    for (const seed of RUNS) expect(run(seed, town, bids).result.lostFights).toBeLessThanOrEqual(4);
  });
});

describe("the council enacts its mayor's platform", () => {
  it("after an election, its policies are the mayor's platform", () => {
    const people: Record<string, PersonState> = {};
    for (let i = 0; i < 40; i++) people[`p${String(i).padStart(2, "0")}`] = person("town", "worker", 0);
    people["councillor-a"] = person("town", "politician", 0);
    const politicians: Record<string, PoliticianState> = { "councillor-a": { id: "councillor-a", offers: {} } };
    const run = runCouncilElection({
      townId: "town",
      day: 50,
      seed: electionSeed(1, 50, "town"),
      people,
      politicians,
      council: createCouncil(),
      buildings: 12,
      ownsBusiness: () => false,
      markets: {},
      gangs: {},
      officers: {},
    });
    // Everyone here wants 10% tax and basic income at 18, and nobody wants free healthcare: that is the platform, and it is enacted.
    expect(run.result.mayor).toBe("councillor-a");
    expect(policiesOf(run.council)).toEqual({ salesTaxPercent: 10, allowancePerDay: 18, freeHealthcare: false });
  });
});
