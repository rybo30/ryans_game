import { describe, expect, it } from 'vitest';
import { CREATURES, FINALISTS, HYBRIDS, LEGENDARIES, STARTER_IDS, getSpecies } from './creatures';
import { ELEMENT_TYPES } from './elements';
import { LEGENDARY_MOVES, MOVES, getMove } from './moves';

// Guards against mistakes when creatures and moves are added or edited by hand.
describe('move definitions', () => {
  it('have unique ids', () => {
    const ids = [...MOVES, ...LEGENDARY_MOVES].map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const move of [...MOVES, ...LEGENDARY_MOVES]) {
    it(`${move.id} has sensible numbers`, () => {
      expect(ELEMENT_TYPES).toContain(move.type);
      expect(Number.isInteger(move.accuracyPercent)).toBe(true);
      expect(move.accuracyPercent).toBeGreaterThanOrEqual(1);
      expect(move.accuracyPercent).toBeLessThanOrEqual(100);
      expect(Number.isInteger(move.damagePercent)).toBe(true);
      expect(move.damagePercent).toBeGreaterThanOrEqual(1);
      expect(move.damagePercent).toBeLessThanOrEqual(100);
    });
  }

  it('throw on an unknown id', () => {
    expect(() => getMove('not-a-move')).toThrow();
  });
});

describe('creature definitions', () => {
  it('have unique ids', () => {
    const ids = [...CREATURES, ...LEGENDARIES, ...HYBRIDS, ...FINALISTS].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('include every starter', () => {
    for (const id of STARTER_IDS) expect(() => getSpecies(id)).not.toThrow();
  });

  for (const species of [...CREATURES, ...LEGENDARIES, ...HYBRIDS, ...FINALISTS]) {
    describe(species.id, () => {
      it('knows four different moves that all exist', () => {
        expect(species.moveIds).toHaveLength(4);
        expect(new Set(species.moveIds).size).toBe(4);
        for (const id of species.moveIds) expect(() => getMove(id)).not.toThrow();
      });

      it('only knows moves of its own type, or both of a hybrid\'s', () => {
        const types = new Set(species.moveIds.map((id) => getMove(id).type));
        expect(types).toEqual(new Set([species.type, ...(species.secondType ? [species.secondType] : [])]));
      });

      it('starts with a positive whole-number level and attack', () => {
        for (const n of [species.startingLevel, species.startingAttack]) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n).toBeGreaterThan(0);
        }
      });
    });
  }
});
