import { describe, expect, it } from 'vitest';
import { bargainsMenu, BARGAINS_EXPLAINED, bribeAmountMenu, bribeGangMenu, campaignMenu, electionChoiceId, nextVoteDay, readElectionChoice } from './electionMenu';
import { withPlayer } from '../simulation/playerActions';
import { PLAYER_ID } from '../simulation/people';
import { setBribe, setStanding } from '../simulation/playerElection';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';

const CREW = 'tin-street-crew';

function world(bank: number): WorldState {
  const w = withPlayer(tutorialWorld(1));
  return { ...w, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank } } };
}

describe('the distressed businesses page', () => {
  const councillor = (): WorldState => {
    const w = world(5000);
    return { ...w, politicians: { ...w.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } } };
  };

  it('is offered first to a councillor, with how many are for sale, and to nobody else', () => {
    const w = councillor();
    const shop = Object.values(w.markets).find((m) => m.ownerId !== PLAYER_ID)!;
    const withOne = { ...w, bargains: { [shop.id]: { marketId: shop.id, ownerId: shop.ownerId, price: 40, until: w.day + 7 } } };
    expect(campaignMenu(withOne).choices[0].label).toBe('Distressed businesses for sale (1)');
    expect(bargainsMenu(withOne).choices.map((c) => readElectionChoice(c.id)?.kind)).toEqual(['bargain', 'menu']);
    expect(campaignMenu(world(5000)).choices.some((c) => c.label.startsWith('Distressed'))).toBe(false);
  });

  it('explains itself only when asked to, and says so when nothing is for sale', () => {
    expect(bargainsMenu(councillor(), undefined, true).line).toContain(BARGAINS_EXPLAINED);
    expect(bargainsMenu(councillor()).line).not.toContain(BARGAINS_EXPLAINED);
    expect(bargainsMenu(councillor()).line).toContain('Nobody in your town');
  });
});

describe('the council campaign menus', () => {
  it('every choice id reads back as the choice that made it', () => {
    const choices = [
      { kind: 'menu' as const },
      { kind: 'stand' as const, stands: true },
      { kind: 'stand' as const, stands: false },
      { kind: 'stand' as const, stands: true, townId: 'crestview' },
      { kind: 'keep' as const, townId: 'millwick' },
      { kind: 'bribe-menu' as const },
      { kind: 'gang' as const, gangId: 'a:b' },
      { kind: 'amount' as const, gangId: CREW, amount: 250 },
      { kind: 'drop' as const },
      { kind: 'bargains' as const },
      { kind: 'bargain' as const, marketId: 'a:b' },
      { kind: 'back' as const },
    ];
    for (const choice of choices) expect(readElectionChoice(electionChoiceId(choice))).toEqual(choice);
    expect(readElectionChoice('something-else')).toBeNull();
  });

  it('offers standing, and the bribe, and says when the next vote is', () => {
    const menu = campaignMenu(world(5000));
    expect(menu.choices.map((c) => c.label)).toEqual(["Stand in Tin Street's next vote", 'Bribe a gang to supervise the vote in Tin Street', 'Run for County President (vote on day 75)', 'Back']);
    // Before Chapter 10, the player can't run for President.
    expect(campaignMenu(world(5000), undefined, null, false).choices.some((c) => c.label.includes('President'))).toBe(false);
    expect(menu.line).toContain('No plan yet');
    expect(menu.line).toContain('day 51');
    expect(nextVoteDay(world(5000), 'tin-street')).toBe(51);
  });

  it('after planning, the menu shows the plan and can drop the bribe', () => {
    const planned = setBribe(setStanding(world(5000), true).world, CREW, 100).world;
    const menu = campaignMenu(planned);
    expect(menu.line).toContain('You will stand');
    expect(menu.choices.map((c) => c.label)).toContain('Take my name off the ballot in Tin Street');
    expect(menu.choices.map((c) => c.label)).toContain('Drop the bribe');
  });

  it('offers to stand in the town the player is standing in, any town', () => {
    const menu = campaignMenu(world(5000), undefined, 'crestview');
    const stand = menu.choices.find((c) => c.label.startsWith("Stand in Crestview's next vote"))!;
    expect(readElectionChoice(stand.id)).toEqual({ kind: 'stand', stands: true, townId: 'crestview' });
  });

  it('with two seats, asks only which to keep', () => {
    const w = world(5000);
    const councils = { ...w.councils, 'tin-street': { ...w.councils['tin-street'], councillors: [PLAYER_ID] }, crestview: { ...w.councils.crestview, councillors: [PLAYER_ID] } };
    const politicians = { ...w.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } };
    const menu = campaignMenu({ ...w, councils, politicians });
    expect(menu.choices.map((c) => c.label)).toEqual(['Keep my seat in Crestview', 'Keep my seat in Tin Street']);
  });

  it('bribe amounts are only the ones the player can pay', () => {
    const menu = bribeAmountMenu(world(120), CREW);
    expect(menu.choices.map((c) => c.label)).toEqual(['25 coins', '50 coins', '100 coins', 'Back']);
  });

  it('lists only gangs with someone in the player\'s town', () => {
    const menu = bribeGangMenu(world(5000));
    expect(menu.choices.some((c) => readElectionChoice(c.id)?.kind === 'gang')).toBe(true);
  });
});
