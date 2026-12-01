import { describe, expect, it } from 'vitest';
import { NPCS } from '../npc/npcs';
import { findBuildings, hasEnoughStorefronts } from './buildings';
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

  it('has two homes and one storefront, which follows the storefront rule', () => {
    const buildings = findBuildings(TEST_MAP);
    expect(buildings.map((b) => b.kind).sort()).toEqual(['home', 'home', 'storefront']);
    expect(hasEnoughStorefronts(buildings)).toBe(true);
  });

  it("the storefront is Marta's shop: she stands just outside its door", () => {
    const shop = findBuildings(TEST_MAP).find((b) => b.kind === 'storefront')!;
    const marta = NPCS.find((npc) => npc.id === 'marta')!;
    expect(Math.abs(marta.home.x - shop.door.x)).toBeLessThanOrEqual(2);
    expect(marta.home.y - shop.door.y).toBeGreaterThan(0);
    expect(marta.home.y - shop.door.y).toBeLessThanOrEqual(2);
  });

  it('lets the player walk somewhere from the spawn point', () => {
    const { x, y } = TEST_MAP_SPAWN;
    const neighbours = [grid[y - 1]?.[x], grid[y + 1]?.[x], grid[y][x - 1], grid[y][x + 1]];
    expect(neighbours.some((t) => t !== undefined && !isSolid(t))).toBe(true);
  });
});
