import { describe, expect, it } from 'vitest';
import { createCreature, movesOf, withMoves, type Creature } from './creature';
import { getSpecies } from './creatures';
import { BABY_NUKE_ID, moveStats, teachBabyNuke, teachableMoves, teachInBattleMove } from './teaching';

const dragon = (): Creature => createCreature(getSpecies('dragon'));
/** A rhino that knows one move, so there's room to learn. */
const roomy = (): Creature => withMoves(createCreature(getSpecies('rhino')), ['earthquake']);
const FULL_RHINO = ['earthquake', 'horn-charge', 'pebble-barrage', 'turf-stomp'];

describe('Nuclear Material (Baby Nuke)', () => {
  it('teaches Baby Nuke to a creature with room', () => {
    const r = teachBabyNuke(roomy());
    expect(r.ok).toBe(true);
    if (r.ok) expect(movesOf(r.creature)).toEqual(['earthquake', BABY_NUKE_ID]);
  });

  it('is refused if the creature already knows Baby Nuke', () => {
    expect(teachBabyNuke(dragon()).ok).toBe(false);
  });

  it('is refused for a full creature until the owner picks a move to forget', () => {
    const full = withMoves(createCreature(getSpecies('rhino')), FULL_RHINO);
    expect(teachBabyNuke(full).ok).toBe(false);
    const r = teachBabyNuke(full, 'horn-charge');
    expect(r.ok).toBe(true);
    if (r.ok) expect(movesOf(r.creature)).toEqual(['earthquake', 'pebble-barrage', 'turf-stomp', BABY_NUKE_ID]);
  });

  it('will not forget a move the creature does not know', () => {
    const full = withMoves(createCreature(getSpecies('rhino')), FULL_RHINO);
    expect(teachBabyNuke(full, 'flamethrower').ok).toBe(false);
  });
});

describe('Easy Street (a move of choice)', () => {
  it('teaches an in-battle move from any species', () => {
    const r = teachInBattleMove(roomy(), 'flamethrower');
    expect(r.ok).toBe(true);
    if (r.ok) expect(movesOf(r.creature)).toContain('flamethrower');
  });

  it('refuses a move that works outside battle, such as Baby Nuke or Tsunami', () => {
    expect(teachInBattleMove(roomy(), BABY_NUKE_ID).ok).toBe(false);
    expect(teachInBattleMove(roomy(), 'tsunami').ok).toBe(false);
  });

  it('refuses a move the creature already knows', () => {
    expect(teachInBattleMove(dragon(), 'flamethrower').ok).toBe(false);
  });

  it('the picker offers only in-battle moves, and their stats', () => {
    const picks = teachableMoves();
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.every((m) => !m.usableOutsideBattle)).toBe(true);
    expect(moveStats('flamethrower')).toEqual({ name: 'Flamethrower', type: 'fire', accuracyPercent: 95, powerPercent: 65 });
  });
});
