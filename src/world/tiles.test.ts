import { describe, expect, it } from 'vitest';
import { parseAsciiMap, SOLID_TILES, TILE, TILE_COUNT, toAsciiMap } from './tiles';

describe('tile definitions', () => {
  it('uses ids 0..TILE_COUNT-1 with no gaps or duplicates', () => {
    // Tile ids index into the tileset texture, so they must be contiguous.
    const ids = Object.values(TILE).sort((a, b) => a - b);
    expect(ids).toEqual([...Array(TILE_COUNT).keys()]);
  });

  it('treats trees, water, and walls as solid, and ground as walkable', () => {
    expect(SOLID_TILES).toEqual(expect.arrayContaining([TILE.TREE, TILE.WATER, TILE.WALL]));
    for (const walkable of [TILE.GRASS, TILE.FLOWERS, TILE.PATH, TILE.SCORCHED, TILE.RUBBLE]) {
      expect(SOLID_TILES).not.toContain(walkable);
    }
  });
});

describe('parseAsciiMap', () => {
  it('converts each character to its tile id', () => {
    expect(parseAsciiMap(['.,=', 'T~#'])).toEqual([
      [TILE.GRASS, TILE.FLOWERS, TILE.PATH],
      [TILE.TREE, TILE.WATER, TILE.WALL],
    ]);
  });

  it('reads destroyed ground', () => {
    expect(parseAsciiMap(['_%'])).toEqual([[TILE.SCORCHED, TILE.RUBBLE]]);
  });

  it('rejects rows of different lengths', () => {
    expect(() => parseAsciiMap(['...', '..'])).toThrow(/row 1 has length 2, expected 3/);
  });

  it('rejects unknown characters and reports where they are', () => {
    expect(() => parseAsciiMap(['...', '.x.'])).toThrow(/Unknown map character 'x' at \(1, 1\)/);
  });

  it('rejects an empty map', () => {
    expect(() => parseAsciiMap([])).toThrow(/no rows/);
  });
});

describe('toAsciiMap', () => {
  it('turns a grid back into the text it came from', () => {
    const rows = ['.,=T', '~#_%'];
    expect(toAsciiMap(parseAsciiMap(rows))).toEqual(rows);
  });

  it('reads door letters as path, and writes them back as path', () => {
    expect(parseAsciiMap(['#s#h#'])).toEqual([[TILE.WALL, TILE.PATH, TILE.WALL, TILE.PATH, TILE.WALL]]);
    expect(toAsciiMap(parseAsciiMap(['#s#h#']))).toEqual(['#=#=#']);
  });

  it('has a character for every tile', () => {
    expect(() => toAsciiMap([Object.values(TILE)])).not.toThrow();
  });
});
