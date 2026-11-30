import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { NPCS } from '../npc/npcs';
import { TEST_MAP, TEST_MAP_SPAWN } from './testMap';
import { parseAsciiMap, SOLID_TILES } from './tiles';
import { pickWildSpecies, WILD_SPAWNS } from './wildCreatures';

// Guards against mistakes when wild spawns are added or edited by hand.
describe('wild spawns', () => {
  const grid = parseAsciiMap(TEST_MAP);

  it('have unique ids', () => {
    const ids = WILD_SPAWNS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const spawn of WILD_SPAWNS) {
    describe(spawn.id, () => {
      it('is on a walkable tile inside the map', () => {
        const tile = grid[spawn.tile.y]?.[spawn.tile.x];
        expect(tile).toBeDefined();
        expect(SOLID_TILES).not.toContain(tile);
      });

      it("isn't on the player's spawn point or an NPC", () => {
        expect(spawn.tile).not.toEqual(TEST_MAP_SPAWN);
        for (const npc of NPCS) expect(spawn.tile).not.toEqual(npc.home);
      });

      it('only lists creatures that exist', () => {
        expect(spawn.speciesIds.length).toBeGreaterThan(0);
        for (const id of spawn.speciesIds) expect(() => getSpecies(id)).not.toThrow();
      });

      it('has positive whole-number stats', () => {
        for (const n of [spawn.level, spawn.attack]) {
          expect(Number.isInteger(n)).toBe(true);
          expect(n).toBeGreaterThan(0);
        }
        expect(spawn.respawnSeconds).toBeGreaterThan(0);
      });
    });
  }

  it('picks each kind of creature depending on the roll', () => {
    const spawn = { ...WILD_SPAWNS[0], speciesIds: ['dragon', 'sharky', 'rhino'] };
    expect(pickWildSpecies(spawn, () => 0)).toBe('dragon');
    expect(pickWildSpecies(spawn, () => 0.5)).toBe('sharky');
    expect(pickWildSpecies(spawn, () => 0.9999)).toBe('rhino');
  });
});
