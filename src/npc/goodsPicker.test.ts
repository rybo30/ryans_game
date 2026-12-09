import { describe, expect, it } from 'vitest';
import { isFull, pickerChoiceId, readPickerChoice, teachCreatureMenu, teachForgetMenu, teachMoveMenu } from './goodsPicker';
import { withPlayer } from '../simulation/playerActions';
import { PLAYER_ID } from '../simulation/people';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';

function withParty(creatures: { speciesId: string; level: number; attack: number; health: number; moves?: string[] }[]): WorldState {
  const base = withPlayer(tutorialWorld(1));
  return { ...base, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], creatures } } };
}

describe('the teaching pickers', () => {
  it('every choice reads back as the choice that made it', () => {
    const choices = [
      { kind: 'creature' as const, goodId: 'easy-street', index: 2 },
      { kind: 'move' as const, goodId: 'easy-street', index: 0, moveId: 'flamethrower' },
      { kind: 'forget' as const, goodId: 'nuclear-material', index: 1, moveId: null, forgetId: 'sudz' },
      { kind: 'back' as const },
    ];
    for (const c of choices) expect(readPickerChoice(pickerChoiceId(c))).toEqual(c);
  });

  it('Easy Street lists only the moves the creature does not know, with their element, accuracy and power', () => {
    const world = withParty([{ speciesId: 'dragon', level: 50, attack: 5, health: 50, moves: ['flamethrower'] }]);
    const menu = teachMoveMenu(world, 'easy-street', 0);
    expect(menu.choices.some((c) => c.label.startsWith('Flamethrower'))).toBe(false);
    expect(menu.choices.find((c) => c.label.includes('Magma Spit') || c.label.includes('Sudz'))?.label).toMatch(/· \w+ · \d+% accuracy · \d+% power$/);
  });

  it('a full creature is asked which move to forget, and the creature menu shows each one\'s moves', () => {
    const world = withParty([{ speciesId: 'dragon', level: 50, attack: 5, health: 50, moves: ['sudz', 'ember-fang', 'cinder-dash', 'magma-spit'] }]);
    expect(isFull(world, 0)).toBe(true);
    expect(teachForgetMenu(world, 'nuclear-material', 0, null).choices.filter((c) => c.label.startsWith('Forget')).length).toBe(4);
    expect(teachCreatureMenu(world, 'nuclear-material').choices[0].label).toContain('Sudz');
  });
});
