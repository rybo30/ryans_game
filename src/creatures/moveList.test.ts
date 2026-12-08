import { describe, expect, it } from 'vitest';
import { createCreature, MAX_MOVES, movesOf, outsideBattleMove, useMove, withMoves, type Creature } from './creature';
import { getSpecies } from './creatures';
import { chooseWildMove } from '../battle/battle';

const dragon = (): Creature => createCreature(getSpecies('dragon'));
const rhino = (): Creature => createCreature(getSpecies('rhino'));

describe('movesOf', () => {
  it("is the species' moves until a creature's own list is set", () => {
    expect(movesOf(dragon())).toEqual(getSpecies('dragon').moveIds);
  });

  it("uses the creature's own list once it has one", () => {
    const d = withMoves(dragon(), ['flamethrower']);
    expect(movesOf(d)).toEqual(['flamethrower']);
  });
});

describe('withMoves', () => {
  it("drops the list again when it matches the species' moves, so the creature saves without one", () => {
    const changed = withMoves(dragon(), ['flamethrower']);
    const back = withMoves(changed, [...getSpecies('dragon').moveIds]);
    expect(back.moves).toBeUndefined();
  });

  it('refuses an unknown move, a repeat, an empty list, or too many moves', () => {
    expect(() => withMoves(dragon(), ['no-such-move'])).toThrow();
    expect(() => withMoves(dragon(), ['baby-nuke', 'baby-nuke'])).toThrow();
    expect(() => withMoves(dragon(), [])).toThrow();
    expect(() => withMoves(dragon(), ['baby-nuke', 'flamethrower', 'fire-slice', 'ember-fang', 'cinder-dash'])).toThrow();
    expect(MAX_MOVES).toBe(4);
  });
});

describe('a forgotten move', () => {
  it('cannot be used in battle', () => {
    const d = withMoves(dragon(), ['flamethrower']);
    expect(() => useMove(d, 'baby-nuke', rhino(), () => 0)).toThrow();
    expect(useMove(d, 'flamethrower', rhino(), () => 0).hit).toBe(true);
  });

  it('is not chosen by a wild creature that learned something else', () => {
    const wild = withMoves(rhino(), ['tectonic-horn']);
    expect(chooseWildMove(wild, () => 0.99)).toBe('tectonic-horn');
  });

  it('a learned out-of-battle move is found from the creature’s own list', () => {
    const d = withMoves(dragon(), ['flamethrower']);
    expect(outsideBattleMove(d)).toBeNull();
    expect(outsideBattleMove(dragon())?.id).toBe('baby-nuke');
  });
});
