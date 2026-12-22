import { describe, expect, it } from 'vitest';
import { findPath } from '../npc/dailyLife';
import { CAVE_LINKS } from './caves';
import { withHollows } from './legendHollows';
import { isAboard, LAGOON_ARRIVAL, SUBMARINE_DOCK, SUBMARINE_ENTRANCE, SUBMARINE_HATCHWAYS, SUBMARINE_LADDER, SUBMARINE_PASSENGERS, SUBMARINE_PATCH, withSubmarine } from './submarineRoom';
import { parseAsciiMap, SOLID_TILES, TILE, toAsciiMap, type TileId } from './tiles';
import { TOWN_HALL_PATCH, withTownHall } from './townHallRoom';
import { gateOf, RESERVE_LAYOUT, WORLD_LAYOUT, WORLD_MAP } from './worldMap';

const fresh = parseAsciiMap(WORLD_MAP);
const others = withHollows(withTownHall(fresh));
const grid = withSubmarine(others);

describe("the submarine's inside", () => {
  it('lies in solid forest, clear of every town, reserve and other hidden place', () => {
    const { at, rows } = SUBMARINE_PATCH;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) expect(others[at.y + y][at.x + x]).toBe(TILE.TREE);
    for (const p of [...WORLD_LAYOUT, ...RESERVE_LAYOUT, { id: 'town hall', ...TOWN_HALL_PATCH }]) {
      const apart = p.at.x >= at.x + rows[0].length || p.at.x + p.rows[0].length <= at.x || p.at.y >= at.y + rows.length || p.at.y + p.rows.length <= at.y;
      expect(apart, p.id).toBe(true);
    }
  });

  it('can be laid again without changing, and survives being saved', () => {
    expect(withSubmarine(grid)).toEqual(grid);
    expect(parseAsciiMap(toAsciiMap(grid))).toEqual(grid);
  });

  it('runs from the ladder to the passengers, and closing any one hatchway shuts the way', () => {
    for (const cell of [SUBMARINE_LADDER, ...SUBMARINE_PASSENGERS]) expect(findPath(grid, SUBMARINE_ENTRANCE, cell)).toBeTruthy();
    expect(findPath(grid, SUBMARINE_ENTRANCE, SUBMARINE_DOCK)).toBeFalsy();
    for (const hatchway of SUBMARINE_HATCHWAYS) {
      expect(isAboard(hatchway)).toBe(true);
      const shut: TileId[][] = grid.map((row) => [...row]);
      shut[hatchway.y][hatchway.x] = TILE.WALL;
      expect(findPath(shut, SUBMARINE_ENTRANCE, SUBMARINE_PASSENGERS[0])).toBeFalsy();
    }
  });

  it("comes up beside the Lagoon's road, a walk from where the van stops", () => {
    for (const cell of [SUBMARINE_DOCK, LAGOON_ARRIVAL]) {
      expect(SOLID_TILES.includes(grid[cell.y][cell.x])).toBe(false);
      expect(CAVE_LINKS.some(({ from }) => from.x === cell.x && from.y === cell.y)).toBe(false);
    }
    expect(grid[SUBMARINE_DOCK.y][SUBMARINE_DOCK.x + 1]).toBe(TILE.WATER);
    expect(findPath(grid, LAGOON_ARRIVAL, SUBMARINE_DOCK)!.length).toBeLessThan(12);
    expect(findPath(grid, SUBMARINE_DOCK, gateOf('stonefield'))).toBeTruthy();
  });
});
