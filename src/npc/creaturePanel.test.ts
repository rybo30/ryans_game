import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { creaturePanel, vetReply } from './creaturePanel';

describe('the creatures panel', () => {
  const base = withPlayer(createWorldState(3));
  const world = {
    ...base,
    people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], creatures: [{ speciesId: 'dragon', level: 6, attack: 6, health: 0, exp: 2 }] } },
  };

  it('lists the party with health, attack, experience and moves', () => {
    const panel = creaturePanel(world, null);
    expect(panel.summary[0]).toBe('Party 1/6');
    const line = panel.sections[0].lines[0];
    expect(line).toContain('Dragon (fire) · Lv 6 · !! knocked out · attack 6 · exp 2/6');
    expect(line).toContain('Baby Nuke');
    expect(panel.summary[1]).toContain('Out of town');
  });

  it('points a player with no creatures to Marta', () => {
    expect(creaturePanel(base, null).sections[0].lines[0]).toContain('Marta');
  });

  it('says why the vet could not help', () => {
    expect(vetReply(world, { done: false, reason: 'all-well' })).toContain('fine shape');
    expect(vetReply(world, { done: false, reason: 'out-of-town' })).toContain('no vet out here');
  });
});
