import { describe, expect, it } from 'vitest';
import { CHAMBERS, STAIR_TILES } from './chambers';
import { ROAMING_AREAS } from './wildRoaming';
import { WILD_SPAWNS } from './wildCreatures';

describe('the chambers have their own creatures', () => {
  it('every chamber has a spawn of its own, with its own creatures and level range', () => {
    expect(CHAMBERS).toHaveLength(6);
    for (const chamber of CHAMBERS) {
      const spawn = WILD_SPAWNS.find((s) => s.id === chamber.id);
      expect(spawn, chamber.id).toBeDefined();
      expect(spawn!.tiles.length).toBe(chamber.spawnPoints);
      expect(spawn!.speciesIds.length).toBeGreaterThan(0);
      expect(spawn!.level).toEqual(chamber.level);
    }
  });

  it('creatures stay on the chamber floor and never stand on a stair', () => {
    for (const chamber of CHAMBERS) {
      const area = ROAMING_AREAS[chamber.id];
      const inside = (c: { x: number; y: number }) => c.x >= chamber.at.x && c.x < chamber.at.x + chamber.width && c.y >= chamber.at.y && c.y < chamber.at.y + chamber.height;
      for (const tile of area.land) {
        expect(inside(tile)).toBe(true);
        expect(STAIR_TILES.has(`${tile.x},${tile.y}`)).toBe(false);
      }
      const spawn = WILD_SPAWNS.find((s) => s.id === chamber.id)!;
      for (const tile of spawn.tiles) expect(STAIR_TILES.has(`${tile.x},${tile.y}`)).toBe(false);
    }
  });
});
