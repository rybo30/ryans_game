import { describe, expect, it } from 'vitest';
import { findPath } from '../npc/dailyLife';
import { parseAsciiMap, toAsciiMap, TILE, type TileId } from './tiles';
import { isInTownHall, TOWN_HALL_BACK, TOWN_HALL_ENTRANCE, TOWN_HALL_EXIT, TOWN_HALL_GAPS, TOWN_HALL_PATCH, withTownHall } from './townHallRoom';
import { RESERVE_LAYOUT, WORLD_LAYOUT, WORLD_MAP } from './worldMap';

const fresh = parseAsciiMap(WORLD_MAP);
const grid = withTownHall(fresh);

describe('the Town Hall room', () => {
  it('lies in solid forest, clear of every town and reserve', () => {
    const { at, rows } = TOWN_HALL_PATCH;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) expect(fresh[at.y + y][at.x + x]).toBe(TILE.TREE);
    for (const p of [...WORLD_LAYOUT, ...RESERVE_LAYOUT]) {
      const apart = p.at.x >= at.x + rows[0].length || p.at.x + p.rows[0].length <= at.x || p.at.y >= at.y + rows.length || p.at.y + p.rows.length <= at.y;
      expect(apart, p.id).toBe(true);
    }
  });

  it('can be laid again without changing, and survives being saved', () => {
    expect(withTownHall(grid)).toEqual(grid);
    expect(parseAsciiMap(toAsciiMap(grid))).toEqual(grid);
  });

  it('runs from the doormat to the back, and closing any one gap shuts the way', () => {
    expect(findPath(grid, TOWN_HALL_ENTRANCE, TOWN_HALL_BACK)).toBeTruthy();
    expect(findPath(grid, TOWN_HALL_ENTRANCE, TOWN_HALL_EXIT)).toBeTruthy();
    for (const gap of TOWN_HALL_GAPS) {
      expect(isInTownHall(gap)).toBe(true);
      const shut: TileId[][] = grid.map((row) => [...row]);
      shut[gap.y][gap.x] = TILE.WALL;
      expect(findPath(shut, TOWN_HALL_ENTRANCE, TOWN_HALL_BACK)).toBeFalsy();
    }
  });
});
