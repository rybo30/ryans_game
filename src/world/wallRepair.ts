/**
 * A building's walls on the map follow the building's state (2026-12-13):
 * a blast turns walls to rubble, and they stand again once the building is
 * repaired. Pure logic: the map is a grid of tile ids, a building is the
 * rectangle covering its walls and door (see buildings.ts).
 */

import type { TileChange, TilePos } from './destruction';
import { TILE, type TileId } from './tiles';

/** The rectangle a building covers on the map, in tiles. */
export interface BuildingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function contains(rect: BuildingRect, x: number, y: number): boolean {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

/** Whether a blast broke any of a building's walls. */
export function wallsBroken(rect: BuildingRect, changes: readonly TileChange[]): boolean {
  return changes.some((c) => c.to === TILE.RUBBLE && contains(rect, c.x, c.y));
}

/**
 * The map with the walls of whole buildings standing again: every rubble
 * tile inside one of `whole` (only ever a wall before) becomes wall.
 * Returns the new grid and the tiles rebuilt.
 */
export function rebuildWalls(grid: readonly (readonly TileId[])[], whole: readonly BuildingRect[]): { grid: TileId[][]; rebuilt: TilePos[] } {
  const next = grid.map((row) => [...row]);
  const rebuilt: TilePos[] = [];
  for (const rect of whole) {
    for (let y = rect.y; y < rect.y + rect.height; y++) {
      for (let x = rect.x; x < rect.x + rect.width; x++) {
        if (next[y]?.[x] !== TILE.RUBBLE) continue;
        next[y][x] = TILE.WALL;
        rebuilt.push({ x, y });
      }
    }
  }
  return { grid: next, rebuilt };
}
