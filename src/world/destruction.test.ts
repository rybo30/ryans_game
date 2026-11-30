import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { blast, blastRadius, DESTROYED_TILE, TILE_TOUGHNESS, tilesInRadius } from './destruction';
import { parseAsciiMap, SOLID_TILES, TILE } from './tiles';

function creature(level: number, attack: number): Creature {
  return { speciesId: 'dragon', level, attack, health: level };
}

describe('blastRadius', () => {
  it('equals the creature level', () => {
    expect(blastRadius(creature(5, 5))).toBe(5);
    expect(blastRadius(creature(50, 30))).toBe(50);
  });
});

describe('tilesInRadius', () => {
  it('is just the centre at radius 0', () => {
    expect(tilesInRadius({ x: 5, y: 5 }, 0, 10, 10)).toEqual([{ x: 5, y: 5 }]);
  });

  it('is a circle, not a square', () => {
    const tiles = tilesInRadius({ x: 5, y: 5 }, 1, 10, 10);
    expect(tiles).toHaveLength(5); // centre plus up, down, left, right
    expect(tiles).not.toContainEqual({ x: 4, y: 4 });
    expect(tilesInRadius({ x: 10, y: 10 }, 5, 30, 30)).toHaveLength(81);
  });

  it('stays inside the map', () => {
    const tiles = tilesInRadius({ x: 0, y: 0 }, 2, 10, 10);
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeGreaterThanOrEqual(0);
    }
    expect(tiles).toHaveLength(6);
  });
});

describe('blast', () => {
  const grid = parseAsciiMap([
    '.....',
    '.,=T.',
    '.#~..',
    '.....',
  ]);

  it('destroys everything in range that the attack can break', () => {
    const { grid: after, changes } = blast(grid, { x: 2, y: 1 }, creature(1, 5));
    // Radius 1 around (2,1): (2,0) grass, (1,1) flowers, (2,1) path, (3,1) tree, (2,2) water.
    expect(after).toEqual(
      parseAsciiMap([
        '.._..',
        '.___.',
        '.#~..',
        '.....',
      ]),
    );
    expect(changes).toHaveLength(4);
  });

  it('turns buildings into rubble', () => {
    const { grid: after } = blast(grid, { x: 1, y: 2 }, creature(0, 5));
    expect(after[2][1]).toBe(TILE.RUBBLE);
  });

  it('only breaks what is weak enough for the attack skill', () => {
    const weak = blast(grid, { x: 2, y: 1 }, creature(2, 2));
    const broken = new Set(weak.changes.map((c) => c.from));
    expect(broken).toEqual(new Set([TILE.GRASS, TILE.FLOWERS, TILE.TREE]));
    expect(weak.grid[1][2]).toBe(TILE.PATH); // toughness 3
    expect(weak.grid[2][1]).toBe(TILE.WALL); // toughness 5
  });

  it('never changes water or already-destroyed ground', () => {
    const once = blast(grid, { x: 2, y: 2 }, creature(10, 99));
    expect(once.grid[2][2]).toBe(TILE.WATER);
    const twice = blast(once.grid, { x: 2, y: 2 }, creature(10, 99));
    expect(twice.changes).toEqual([]);
  });

  it("doesn't change the original map", () => {
    blast(grid, { x: 2, y: 1 }, creature(5, 5));
    expect(grid[1][2]).toBe(TILE.PATH);
  });
});

describe('destruction rules', () => {
  it('every breakable tile has something to become, and the result is walkable', () => {
    for (const key of Object.keys(TILE_TOUGHNESS)) {
      const to = DESTROYED_TILE[Number(key) as keyof typeof DESTROYED_TILE];
      expect(to).toBeDefined();
      expect(SOLID_TILES).not.toContain(to);
    }
  });

  it('a starter (attack 5) can break everything breakable', () => {
    for (const toughness of Object.values(TILE_TOUGHNESS)) expect(toughness).toBeLessThanOrEqual(5);
  });
});
