import { describe, expect, it } from 'vitest';
import { findBuildings } from '../world/buildings';
import { buildTown, rulesBroken } from '../world/townBuilder';
import { buildingById } from '../world/worldMap';
import { createWorldState } from './world';
import { ARENA_RULES, arenaTierFor, type ArenaTier } from './pitSimulation';

const empty = (): Record<ArenaTier, number> => ({ standing: 0, seats: 0, boxes: 0 });

describe('the colosseum building', () => {
  it('stands once in a city, with one door, a path down to the street, and breaks no town rule', () => {
    for (const seed of [1, 5, 12]) {
      const town = buildTown(seed, 'urban', { arena: true });
      const arenas = findBuildings(town.rows).filter((b) => b.kind === 'arena');
      expect(arenas).toHaveLength(1);
      const { door } = arenas[0];
      expect(town.rows[door.y + 1][door.x]).toBe('=');
      expect(rulesBroken(town)).toEqual([]);
    }
  });

  it('is only ever a city\'s, and a city without one has none', () => {
    expect(() => buildTown(1, 'rural', { arena: true })).toThrow(/Only a city/);
    expect(findBuildings(buildTown(1, 'urban').rows).some((b) => b.kind === 'arena')).toBe(false);
  });

  it('is the one pit of a generated world, in its biggest city', () => {
    const world = createWorldState(3);
    const arenaPits = Object.values(world.markets).filter((m) => m.kind === 'pit' && buildingById(m.buildingId).kind === 'arena');
    expect(arenaPits).toHaveLength(1);
    expect(arenaPits[0].id).toMatch(/-colosseum-1$/);
    expect(arenaPits[0].ownerId).toBeTruthy();
  });
});

describe('the colosseum\'s tiers', () => {
  it('seats the richest in boxes, the comfortable in seats, and everyone else standing', () => {
    expect(arenaTierFor(ARENA_RULES.boxSavings, empty())).toBe('boxes');
    expect(arenaTierFor(ARENA_RULES.seatSavings, empty())).toBe('seats');
    expect(arenaTierFor(0, empty())).toBe('standing');
  });

  it('moves someone down a tier when their tier is full, and fills 500 places in all', () => {
    expect(arenaTierFor(ARENA_RULES.boxSavings, { ...empty(), boxes: ARENA_RULES.boxes })).toBe('seats');
    expect(arenaTierFor(0, { ...empty(), standing: ARENA_RULES.standing })).toBeNull();
    expect(ARENA_RULES.standing + ARENA_RULES.seats + ARENA_RULES.boxes).toBe(500);
  });
});
