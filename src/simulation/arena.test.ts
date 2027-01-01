import { describe, expect, it } from 'vitest';
import { findBuildings } from '../world/buildings';
import { buildTown, rulesBroken } from '../world/townBuilder';
import { buildingById } from '../world/worldMap';
import { createWorldState } from './world';
import { ARENA_RULES, arenaTierFor, type ArenaTier } from './pitSimulation';

const empty = (): Record<ArenaTier, number> => ({ standing: 0, seats: 0, boxes: 0 });

describe('the civic zone in the city', () => {
  it('has the Presidential building and the colosseum once each, each with a door on its road, and breaks no town rule', () => {
    for (const seed of [1, 5, 12]) {
      const town = buildTown(seed, 'urban', { civic: true });
      const buildings = findBuildings(town.rows);
      const colosseum = buildings.filter((b) => b.kind === 'arena');
      const council = buildings.filter((b) => b.kind === 'council');
      expect(colosseum).toHaveLength(1);
      expect(council).toHaveLength(1);
      // The colosseum's door opens onto the road above it, the Presidential building's onto the road below.
      expect(town.rows[colosseum[0].door.y - 1][colosseum[0].door.x]).toBe('=');
      expect(town.rows[council[0].door.y + 1][council[0].door.x]).toBe('=');
      expect(rulesBroken(town)).toEqual([]);
    }
  });

  it('costs the city no shops: it has at least as many as one without the zone', () => {
    for (const seed of [1, 5, 12]) {
      const plain = findBuildings(buildTown(seed, 'urban').rows).filter((b) => b.kind === 'storefront').length;
      const civic = findBuildings(buildTown(seed, 'urban', { civic: true }).rows).filter((b) => b.kind === 'storefront').length;
      expect(civic).toBeGreaterThanOrEqual(plain);
    }
  });

  it('is only ever a city\'s, and a city without one has none', () => {
    expect(() => buildTown(1, 'rural', { civic: true })).toThrow(/Only a city/);
    expect(findBuildings(buildTown(1, 'urban').rows).some((b) => b.kind === 'arena' || b.kind === 'council')).toBe(false);
  });

  it('is the one pit of a generated world, in its biggest city', () => {
    const world = createWorldState(3);
    const arenaPits = Object.values(world.markets).filter((m) => m.kind === 'pit' && buildingById(m.buildingId).kind === 'arena');
    expect(arenaPits).toHaveLength(1);
    expect(arenaPits[0].id).toMatch(/-colosseum-1$/);
    expect(arenaPits[0].ownerId).toBeTruthy();
  });
});

describe("the colosseum's tiers", () => {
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
