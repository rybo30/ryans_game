import { describe, expect, it } from 'vitest';
import { PRESIDENT_RULES } from '../config/economy';
import { presidentGangsMenu, presidentialNews, presidentMenu, presidentOfferMenu, readPresidentChoice, presidentChoiceId } from '../npc/presidentMenu';
import { totalMoney } from './healthChecks';
import { savingsOf } from './bankSimulation';
import type { GangState } from './gangSimulation';
import { PLAYER_ID, type PersonState } from './people';
import { nextPresidentialVote, offerGang, presidentialBids, presidentialNominees, presidentOf, runForPresident, runPresidentialElection, settleBids } from './presidentialElection';
import { withPlayer } from './playerActions';
import { changePair, type Relationships } from './relationships';
import { createWorldState, describeWorldEvent, endDay, type PresidentialElectionEvent, type WorldState } from './world';

const person = (townId: string, extra: Partial<PersonState> = {}): PersonState => ({
  name: 'x', role: 'worker', bank: 100, homeless: false, homeId: null, townId, traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 }, notoriety: 0, jailedUntil: null, ...extra,
});
const gang = (id: string, memberIds: string[]): GangState => ({ id, name: `the ${id}s`, bank: 0, memberIds, homeId: null, lastProvided: {}, rackets: {} });
/** Two towns of 20 voters, two candidates with the same views, and a gang of 5 in each town. */
function county() {
  const people: Record<string, PersonState> = { ann: person('a', { bank: 1000 }), bob: person('b', { bank: 1000 }) };
  for (const town of ['a', 'b']) {
    for (let i = 0; i < 20; i++) people[`${town}${i}`] = person(town);
    for (let i = 0; i < 5; i++) people[`${town}-thug${i}`] = person(town, { role: 'gang-member', traits: { ambition: 0.5, ruthlessness: 1, nerve: 1 } });
  }
  const thugs = (town: string) => Array.from({ length: 5 }, (_, i) => `${town}-thug${i}`);
  return { people, gangs: { alpha: gang('alpha', thugs('a')), beta: gang('beta', thugs('b')) } };
}
const vote = (over: Partial<Parameters<typeof runPresidentialElection>[0]> = {}) => runPresidentialElection({ day: 75, seed: 4, ...county(), candidates: ['ann', 'bob'], bids: [], previous: null, ...over });
const votesOf = (r: ReturnType<typeof vote>, id: string) => r.result.tally.find((c) => c.id === id)!.votes;

describe('the presidential vote', () => {
  it('counts one vote each from every town at once, leaves out the jailed, and the most votes wins', () => {
    const { people } = county();
    people.a0 = { ...people.a0, jailedUntil: 90 };
    const { result } = vote({ people });
    expect(result.electors).toBe(51);
    expect(result.tally.reduce((sum, c) => sum + c.votes, 0)).toBe(51);
    expect(result.winner).toBe(result.tally[0].id);
    expect(result.tally[0].votes).toBeGreaterThanOrEqual(result.tally[1].votes);
  });

  it('is won by whoever is better liked, all else equal', () => {
    const { people } = county();
    const voters = Object.keys(people).filter((id) => id !== 'ann' && id !== 'bob');
    const relationships = voters.slice(0, 30).reduce<Relationships>((r, id) => changePair(r, id, 'bob', 60), {});
    const { result } = vote({ relationships });
    expect(result.winner).toBe('bob');
    // All thirty who like Bob vote for him, and he votes for himself.
    expect(result.tally[0].votes).toBeGreaterThanOrEqual(31);
  });

  it('lets a candidate bribe several gangs, each working its own town, and pays them from the candidate', () => {
    const bids = [{ gangId: 'alpha', candidateId: 'ann', amount: 300 }, { gangId: 'beta', candidateId: 'ann', amount: 200 }];
    const bought = vote({ bids });
    expect(bought.result.backings).toHaveLength(2);
    expect(bought.result.lostFights).toBeGreaterThan(0);
    expect(votesOf(bought, 'ann')).toBeGreaterThan(votesOf(vote(), 'ann'));
    expect(bought.people.ann.bank).toBe(500);
    expect(bought.gangs.alpha.bank).toBe(300);
    expect(bought.gangs.beta.bank).toBe(200);
  });

  it('gives each gang to the highest offer that can be paid, and the loser keeps their money', () => {
    const both = vote({ bids: [{ gangId: 'alpha', candidateId: 'ann', amount: 300 }, { gangId: 'alpha', candidateId: 'bob', amount: 400 }] });
    expect(both.result.backings).toEqual([{ gangId: 'alpha', candidateId: 'bob', amount: 400 }]);
    expect(both.people.ann.bank).toBe(1000);
    // Bob promises more than he has: his second-best offer falls through to Ann.
    const bids = [{ gangId: 'alpha', candidateId: 'bob', amount: 800 }, { gangId: 'beta', candidateId: 'bob', amount: 700 }, { gangId: 'beta', candidateId: 'ann', amount: 50 }];
    expect(settleBids(bids, () => 1000)).toEqual([bids[0], bids[2]]);
  });

  it('elects nobody when nobody stands', () => {
    expect(vote({ candidates: [] }).result).toMatchObject({ winner: null, tally: [] });
  });
});

describe('who stands, and what they pay', () => {
  it('is the President and a few mayors, never the player or anyone in jail, and always someone', () => {
    const people = Object.fromEntries(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'jailed', PLAYER_ID].map((id) => [id, person('a', id === 'jailed' ? { jailedUntil: 99 } : {})]));
    const councils = Object.fromEntries(Object.keys(people).map((id) => [id, { mayor: id }])) as never;
    for (let seed = 0; seed < 50; seed++) {
      const names = presidentialNominees(people, councils, 'm1', seed);
      expect(names[0]).toBe('m1');
      expect(names.length).toBeLessThanOrEqual(PRESIDENT_RULES.maxMayors + 1);
      expect(names).not.toContain(PLAYER_ID);
      expect(names).not.toContain('jailed');
      expect(presidentialNominees(people, councils, null, seed).length).toBeGreaterThan(0);
    }
  });

  it('is split between gangs by the ruthless with money to spare, and never more than they have', () => {
    const { people, gangs } = county();
    const bids = presidentialBids(['ann', 'bob'], { ...people, bob: { ...people.bob, traits: { ...people.bob.traits, ruthlessness: 0.1 } } }, gangs, () => 1000);
    expect(bids.map((b) => [b.candidateId, b.gangId])).toEqual([['ann', 'alpha'], ['ann', 'beta']]);
    expect(bids.reduce((sum, b) => sum + b.amount, 0)).toBeLessThanOrEqual(1000);
  });
});

describe('the election in the world', () => {
  const day75 = (): WorldState => ({ ...withPlayer(createWorldState(2)), day: 75 });

  it('is on day 75 and every 50 days after, moves money without making any, and saves', () => {
    expect([nextPresidentialVote(1), nextPresidentialVote(75), nextPresidentialVote(76)]).toEqual([75, 75, 125]);
    let world = day75();
    // The player stands, rich enough to buy every gang there is, and with some of it only in the bank.
    world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 500 } } };
    world = runForPresident(world, true).world;
    const gangIds = Object.keys(world.gangs);
    for (const id of gangIds) world = offerGang(world, id, 100, savingsOf(world, PLAYER_ID)).world;
    expect(presidentMenu(world, { id: 'x', label: 'Back' }).line).toContain(`${gangIds.length * 100} coins offered`);
    const without = endDay({ ...world, presidentialCampaign: undefined });
    const after = endDay(world);
    const event = after.events.find((e): e is PresidentialElectionEvent => e.type === 'presidential-election')!;
    expect(event.tally.some((c) => c.id === PLAYER_ID)).toBe(true);
    expect(event.tally.reduce((sum, c) => sum + c.votes, 0)).toBe(event.electors);
    expect(event.electors).toBeGreaterThan(500);
    expect(totalMoney(after.world)).toBe(totalMoney(without.world));
    expect(after.world.president?.id).toBe(event.winner);
    expect(presidentOf(after.world)).toBe(event.winner);
    expect(after.world.presidentialCampaign).toBeUndefined();
    expect(describeWorldEvent(event, (id) => id)).toMatch(/County President.*votes/);
    expect(describeWorldEvent({ ...event, tally: [{ id: PLAYER_ID, votes: 2 }], winner: PLAYER_ID }, () => 'you')).toMatch(/^You are the new County President, with 2 votes/);
    expect(presidentialNews(after.world, event)).toMatch(/County President/);
    // Nothing the next day; the office is still held.
    const next = endDay(after.world);
    expect(next.events.some((e) => e.type === 'presidential-election')).toBe(false);
    expect(next.world.president).toMatchObject({ id: event.winner, since: 75 });
  });

  it('keeps the plan until the vote, and leaves the office empty if the President is gone', () => {
    let world = runForPresident(withPlayer(createWorldState(2)), true).world;
    world = endDay(world).world;
    expect(world.presidentialCampaign?.stands).toBe(true);
    expect(presidentOf({ ...world, president: { id: 'nobody', since: 1 } })).toBeNull();
  });
});

describe('the player’s campaign', () => {
  const start = (): WorldState => {
    const world = withPlayer(createWorldState(2));
    return { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 300 } } };
  };

  it('can offer many gangs money, but not more than they have in all; stepping down takes every offer back', () => {
    let world = runForPresident(start(), true).world;
    const [one, two] = Object.keys(world.gangs);
    const wealth = savingsOf(world, PLAYER_ID);
    world = offerGang(world, one, 250, wealth).world;
    expect(offerGang(world, two, 100, wealth).problem).toBe('too-poor');
    expect(offerGang(world, one, 300, wealth).problem).toBeNull();
    expect(offerGang(world, 'nobody', 1, wealth).problem).toBe('no-such-gang');
    expect(presidentGangsMenu(world).choices.some((c) => c.label.includes('(offered 250)'))).toBe(true);
    expect(presidentOfferMenu(world, two).choices.map((c) => c.label)).toEqual(['25 coins', '50 coins', 'Back']);
    expect(offerGang(world, one, 0, wealth).world.presidentialCampaign?.bids).toEqual({});
    expect(runForPresident(world, false).world.presidentialCampaign).toEqual({ stands: false, bids: {} });
  });

  it('reads back every choice it offers', () => {
    for (const choice of [{ kind: 'menu' }, { kind: 'run', stands: true }, { kind: 'gangs' }, { kind: 'gang', gangId: 'a:b' }, { kind: 'offer', gangId: 'a:b', amount: 50 }] as const) {
      expect(readPresidentChoice(presidentChoiceId(choice))).toEqual(choice);
    }
    expect(readPresidentChoice('election:menu')).toBeNull();
  });
});
