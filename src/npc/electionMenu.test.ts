import { describe, expect, it } from 'vitest';
import { bribeAmountMenu, bribeGangMenu, campaignMenu, electionChoiceId, nextVoteDay, readElectionChoice } from './electionMenu';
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

describe('the council campaign menus', () => {
  it('every choice id reads back as the choice that made it', () => {
    const choices = [
      { kind: 'menu' as const },
      { kind: 'stand' as const, stands: true },
      { kind: 'stand' as const, stands: false },
      { kind: 'bribe-menu' as const },
      { kind: 'gang' as const, gangId: 'a:b' },
      { kind: 'amount' as const, gangId: CREW, amount: 250 },
      { kind: 'drop' as const },
      { kind: 'back' as const },
    ];
    for (const choice of choices) expect(readElectionChoice(electionChoiceId(choice))).toEqual(choice);
    expect(readElectionChoice('something-else')).toBeNull();
  });

  it('offers standing, and the bribe, and says when the next vote is', () => {
    const menu = campaignMenu(world(5000));
    expect(menu.choices.map((c) => c.label)).toEqual(['Stand in the next vote', 'Bribe a gang to supervise the vote', 'Back']);
    expect(menu.line).toContain('No plan yet');
    expect(menu.line).toContain('day 51');
    expect(nextVoteDay(world(5000), 'tin-street')).toBe(51);
  });

  it('after planning, the menu shows the plan and can drop the bribe', () => {
    const planned = setBribe(setStanding(world(5000), true).world, CREW, 100).world;
    const menu = campaignMenu(planned);
    expect(menu.line).toContain('You will stand');
    expect(menu.choices.map((c) => c.label)).toContain('Take my name off the ballot');
    expect(menu.choices.map((c) => c.label)).toContain('Drop the bribe');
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
