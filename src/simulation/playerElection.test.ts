import { describe, expect, it } from 'vitest';
import { bribeProblem, campaignInputFor, setBribe, setStanding } from './playerElection';
import { endDay, type CouncilElectionEvent, type WorldState } from './world';
import { PLAYER_ID } from './people';
import { tutorialWorld } from './tutorialWorld';
import { withPlayer } from './playerActions';

const CREW = 'tin-street-crew';

function runDays(world: WorldState, days: number): WorldState {
  for (let i = 0; i < days; i++) world = endDay(world).world;
  return world;
}

/** The tutorial world on the day before Tin Street votes (day 51), with the player able to pay. */
function beforeVote(): WorldState {
  // (Seed 4: the Crew is still about by day 50; since Tin Street's empty shops it breaks up in some worlds, 2026-12-13.)
  const world = runDays(withPlayer(tutorialWorld(4)), 50);
  return { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 10_000 } } };
}

describe('the player plans a council campaign', () => {
  it('stands only when the player is free, and keeps a bribe already planned', () => {
    const world = beforeVote();
    const bribed = setBribe(world, CREW, 100);
    expect(bribed.problem).toBeNull();
    const standing = setStanding(bribed.world, true);
    expect(standing.problem).toBeNull();
    expect(standing.world.playerCampaign).toEqual({ stands: true, bid: { gangId: CREW, amount: 100 } });
    const jailed = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], jailedUntil: world.day + 5 } } };
    expect(setStanding(jailed, true).problem).toBe('jailed');
  });

  it('a bribe needs a gang with someone in the player\'s town, a whole number of coins, and savings to pay it', () => {
    const world = beforeVote();
    expect(bribeProblem(world, 'no-such-gang', 10)).toBe('no-such-gang');
    expect(bribeProblem(world, CREW, 0)).toBe('bad-amount');
    expect(bribeProblem(world, CREW, 2.5)).toBe('bad-amount');
    expect(bribeProblem(world, CREW, 10_001)).toBe('too-poor');
    expect(bribeProblem(world, CREW, 10_000)).toBeNull();
    const elsewhere = { ...world, gangs: { ...world.gangs, [CREW]: { ...world.gangs[CREW], memberIds: ['nobody-here'] } } };
    expect(bribeProblem(elsewhere, CREW, 10)).toBe('gang-not-in-town');
  });

  it('dropping the bribe keeps whether the player stands', () => {
    const standing = setStanding(setBribe(beforeVote(), CREW, 100).world, true).world;
    expect(setBribe(standing, null, 0).world.playerCampaign).toEqual({ stands: true, bid: null });
  });

  it('only the player\'s own town\'s vote gets the plan', () => {
    const plan = { stands: true, bid: { gangId: CREW, amount: 50 } };
    expect(campaignInputFor(plan, 'tin-street', 'tin-street')).toEqual({ playerStands: [PLAYER_ID], bids: [{ gangId: CREW, candidateId: PLAYER_ID, amount: 50 }] });
    expect(campaignInputFor(plan, 'tin-street', 'crestview')).toEqual({ playerStands: [], bids: [] });
    expect(campaignInputFor(undefined, 'tin-street', 'tin-street')).toEqual({ playerStands: [], bids: [] });
  });

  it('on the vote, the player is a candidate, and the plan is used up', () => {
    const planned = setStanding(beforeVote(), true).world;
    const { events, world } = endDay(planned);
    const vote = events.find((e): e is CouncilElectionEvent => e.type === 'council-election' && e.townId === 'tin-street');
    expect(vote).toBeDefined();
    expect(vote!.candidates).toContain(PLAYER_ID);
    expect(world.playerCampaign).toBeUndefined();
  });
});
