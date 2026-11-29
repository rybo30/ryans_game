import { describe, expect, it } from 'vitest';
import { TEST_MAP, TEST_MAP_SPAWN } from './testMap';
import { parseAsciiMap, SOLID_TILES, type TileId } from './tiles';

// Guards against typos when the test map is edited by hand.
describe('test map', () => {
  const grid = parseAsciiMap(TEST_MAP);
  const isSolid = (tile: TileId) => SOLID_TILES.includes(tile);

  it('parses without errors', () => {
    expect(grid.length).toBeGreaterThan(0);
  });

  it('spawns the player inside the map on a walkable tile', () => {
    const { x, y } = TEST_MAP_SPAWN;
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y).toBeLessThan(grid.length);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(grid[0].length);
    expect(isSolid(grid[y][x])).toBe(false);
  });

  it('lets the player walk somewhere from the spawn point', () => {
    const { x, y } = TEST_MAP_SPAWN;
    const neighbours = [grid[y - 1]?.[x], grid[y + 1]?.[x], grid[y][x - 1], grid[y][x + 1]];
    expect(neighbours.some((t) => t !== undefined && !isSolid(t))).toBe(true);
  });
});
