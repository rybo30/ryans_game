import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { NPCS } from '../npc/npcs';
import { PLAYER_SPAWN, WORLD_MAP } from './worldMap';
import { parseAsciiMap, SOLID_TILES } from './tiles';
import { canSeeWild, pickWildSpecies, WILD_LEVELS, WILD_SIGHT_TILES, WILD_SPAWNS, wildStats } from './wildCreatures';
import { RESERVES } from './reserves';
import { ROAMING_AREAS, seededRandom, wildLevel } from './wildRoaming';

// Guards against mistakes when wild spawns are added or edited by hand.
describe('wild spawns', () => {
  const grid = parseAsciiMap(WORLD_MAP);

  it('have unique ids', () => {
    const ids = WILD_SPAWNS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  for (const spawn of WILD_SPAWNS) {
    describe(spawn.id, () => {
      it('has at least one tile, each on walkable ground inside the map', () => {
        expect(spawn.tiles.length).toBeGreaterThan(0);
        for (const tile of spawn.tiles) {
          const kind = grid[tile.y]?.[tile.x];
          expect(kind).toBeDefined();
          expect(SOLID_TILES).not.toContain(kind);
        }
      });

      it("isn't on the player's spawn point or an NPC", () => {
        for (const tile of spawn.tiles) {
          expect(tile).not.toEqual(PLAYER_SPAWN);
          for (const npc of NPCS) expect(tile).not.toEqual(npc.home);
        }
      });

      it('only lists creatures that exist', () => {
        expect(spawn.speciesIds.length).toBeGreaterThan(0);
        for (const id of spawn.speciesIds) expect(() => getSpecies(id)).not.toThrow();
      });

      it('has whole-number level ranges, and a respawn of at least 10 seconds (3 in the Blue Lagoon, the user\'s choice)', () => {
        expect(Number.isInteger(spawn.level.min) && Number.isInteger(spawn.level.max)).toBe(true);
        expect(spawn.level.min).toBeGreaterThan(0);
        expect(spawn.level.max).toBeGreaterThanOrEqual(spawn.level.min);
        expect(spawn.respawnSeconds).toBeGreaterThanOrEqual(spawn.id.includes('lagoon') ? 3 : 10);
      });
    });
  }

  it('picks each kind of creature depending on the roll', () => {
    const spawn = { speciesIds: ['dragon', 'sharky', 'rhino'] };
    expect(pickWildSpecies(spawn, () => 0)).toBe('dragon');
    expect(pickWildSpecies(spawn, () => 0.5)).toBe('sharky');
    expect(pickWildSpecies(spawn, () => 0.9999)).toBe('rhino');
  });

  it("keeps Tin Street's starter spot as it was: level 4, attack 3, staying put", () => {
    const starter = WILD_SPAWNS.find((s) => s.id === 'empty-lot')!;
    expect(starter.area).toBeNull();
    expect(wildStats(starter)).toEqual({ level: 4, attack: 3 });
  });
});

describe('reserve spawns', () => {
  for (const reserve of RESERVES) {
    it(`${reserve.name} puts out ${reserve.spawnPoints} creatures, each on its own tile inside the reserve`, () => {
      // The reserve's own creatures and its zones' together.
      const ids = new Set([reserve.id, ...(reserve.zones ?? []).map((z) => z.id)]);
      const tiles = WILD_SPAWNS.filter((s) => ids.has(s.id)).flatMap((s) => s.tiles);
      expect(tiles).toHaveLength(reserve.spawnPoints);
      expect(new Set(tiles.map((t) => `${t.x},${t.y}`)).size).toBe(reserve.spawnPoints);
      for (const t of tiles) {
        expect(t.x).toBeGreaterThanOrEqual(reserve.at.x);
        expect(t.x).toBeLessThan(reserve.at.x + reserve.width);
        expect(t.y).toBeGreaterThanOrEqual(reserve.at.y);
        expect(t.y).toBeLessThan(reserve.at.y + reserve.height);
      }
    });

    it(`${reserve.name} has levels 5 to 20, attack matching level, and roams its own area`, () => {
      const spawn = WILD_SPAWNS.find((s) => s.id === reserve.id)!;
      expect(spawn.level).toEqual(WILD_LEVELS);
      expect(spawn.attack).toBe('level');
      expect(spawn.area).toBe(ROAMING_AREAS[reserve.id]);
      for (let i = 0; i < 200; i++) {
        const stats = wildStats(spawn, seededRandom(`roll-${i}`));
        expect(stats.level).toBeGreaterThanOrEqual(5);
        expect(stats.level).toBeLessThanOrEqual(20);
        expect(stats.attack).toBe(stats.level);
      }
    });
  }

  it("uses only creatures of the reserve's element, and every creature in the Great Forest", () => {
    const typeOf = (id: string) => getSpecies(id).type;
    for (const reserve of RESERVES.filter((r) => r.element !== 'all')) {
      const spawn = WILD_SPAWNS.find((s) => s.id === reserve.id)!;
      expect(spawn.speciesIds.length).toBeGreaterThan(0);
      expect(spawn.speciesIds.every((id) => typeOf(id) === reserve.element)).toBe(true);
    }
    expect(WILD_SPAWNS.find((s) => s.id === 'reserve-big')!.speciesIds).toHaveLength(50);
  });

  it('keeps lower levels more common (the first half of the range is most of the rolls)', () => {
    const random = seededRandom('spread');
    const levels = Array.from({ length: 4000 }, () => wildLevel(WILD_LEVELS, random));
    const lowHalf = levels.filter((l) => l <= 12).length;
    expect(lowHalf / levels.length).toBeGreaterThan(0.6);
  });
});

describe('seeing wild creatures', () => {
  it('only within 6 tiles of the player, as the crow flies', () => {
    expect(WILD_SIGHT_TILES).toBe(6);
    expect(canSeeWild({ x: 6, y: 0 }, { x: 0, y: 0 })).toBe(true);
    expect(canSeeWild({ x: 6.5, y: 0 }, { x: 0, y: 0 })).toBe(false);
    expect(canSeeWild({ x: 4, y: 4 }, { x: 0, y: 0 })).toBe(true);
    expect(canSeeWild({ x: 5, y: 5 }, { x: 0, y: 0 })).toBe(false);
  });
});
