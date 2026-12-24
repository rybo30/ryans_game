import { describe, expect, it } from 'vitest';
import { bribeProblem, campaignInputFor, keepSeat, playerSeats, setBribe, setStanding } from './playerElection';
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
  // (The first world where the Crew is still about by day 50: it breaks up in some, 2026-12-13.)
  let world = runDays(withPlayer(tutorialWorld(1)), 50);
  for (let seed = 2; !world.gangs[CREW] && seed <= 20; seed++) world = runDays(withPlayer(tutorialWorld(seed)), 50);
  return { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 10_000 } } };
}

describe('the player plans a council campaign', () => {
  it('stands only when the player is free, and keeps a bribe already planned', () => {
    const world = beforeVote();
    const bribed = setBribe(world, CREW, 100);
    expect(bribed.problem).toBeNull();
    const standing = setStanding(bribed.world, true);
    expect(standing.problem).toBeNull();
    expect(standing.world.playerCampaign).toEqual({ townId: 'tin-street', stands: true, bid: { gangId: CREW, amount: 100 } });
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
    expect(setBribe(standing, null, 0).world.playerCampaign).toEqual({ townId: 'tin-street', stands: true, bid: null });
  });

  it('only the plan\'s town\'s vote gets the plan (an older plan with no town: the player\'s own)', () => {
    const away = { townId: 'crestview', stands: true, bid: null, ads: 70 };
    expect(campaignInputFor(away, 'tin-street', 'crestview')).toEqual({ playerStands: [PLAYER_ID], bids: [], ads: { [PLAYER_ID]: 70 } });
    expect(campaignInputFor(away, 'tin-street', 'tin-street')).toEqual({ playerStands: [], bids: [], ads: {} });
    const plan = { stands: true, bid: { gangId: CREW, amount: 50 } };
    expect(campaignInputFor(plan, 'tin-street', 'tin-street')).toEqual({ playerStands: [PLAYER_ID], bids: [{ gangId: CREW, candidateId: PLAYER_ID, amount: 50 }], ads: {} });
    expect(campaignInputFor(plan, 'tin-street', 'crestview')).toEqual({ playerStands: [], bids: [], ads: {} });
    expect(campaignInputFor(undefined, 'tin-street', 'tin-street')).toEqual({ playerStands: [], bids: [], ads: {} });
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

describe('the player in any town, one seat at a time (2026-12-22)', () => {
  /** The world on the day before a vote in a town other than the player's own, with the player able to pay. */
  function beforeVoteIn(): { world: WorldState; townId: string } {
    let world = withPlayer(tutorialWorld(4));
    world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 10_000 } } };
    for (let i = 0; i < 60; i++) {
      const next = endDay(world);
      const votes = next.events.filter((e): e is CouncilElectionEvent => e.type === 'council-election');
      if (votes.some((v) => v.townId !== 'tin-street') && i > 0) {
        return { world, townId: votes.find((v) => v.townId !== 'tin-street')!.townId };
      }
      world = next.world;
    }
    throw new Error('no vote outside Tin Street in 60 days');
  }

  it('stands in another town: a candidate there though they live elsewhere, and the plan is used up', () => {
    const { world, townId } = beforeVoteIn();
    const planned = setStanding(world, true, townId).world;
    expect(planned.playerCampaign?.townId).toBe(townId);
    const { events, world: after } = endDay(planned);
    const vote = events.find((e): e is CouncilElectionEvent => e.type === 'council-election' && e.townId === townId)!;
    expect(vote.candidates).toContain(PLAYER_ID);
    expect(after.playerCampaign).toBeUndefined();
    if (vote.winners.includes(PLAYER_ID)) expect(playerSeats(after)).toEqual([townId]);
  });

  it('a plan for one town replaces a plan for another, dropping its bribe', () => {
    const world = beforeVote();
    const bribed = setBribe(world, CREW, 100).world;
    const moved = setStanding(bribed, true, 'crestview').world;
    expect(moved.playerCampaign).toEqual({ townId: 'crestview', stands: true, bid: null });
  });

  it('with two seats, keeping one gives up the other, and a mayor\'s office passes on', () => {
    const world = beforeVote();
    const councils = {
      ...world.councils,
      'tin-street': { ...world.councils['tin-street'], councillors: [PLAYER_ID, 'someone'], mayor: PLAYER_ID },
      crestview: { ...world.councils.crestview, councillors: ['other', PLAYER_ID], mayor: 'other' },
    };
    const two = { ...world, councils };
    expect(playerSeats(two)).toEqual(['crestview', 'tin-street']);
    const kept = keepSeat(two, 'crestview');
    expect(playerSeats(kept)).toEqual(['crestview']);
    expect(kept.councils['tin-street'].councillors).toEqual(['someone']);
    expect(kept.councils['tin-street'].mayor).toBe('someone');
    expect(kept.councils.crestview.mayor).toBe('other');
    expect(keepSeat(two, 'millwick')).toBe(two);
  });
});
