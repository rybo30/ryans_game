/**
 * Ground heals by itself (the user, 2026-12-13): grass, flowers, fields,
 * trees, fences and paths scorched by a creature's power grow back within
 * GROUND_HEAL_DAYS, a few tiles each day, so a burnt patch looks a little
 * better every morning and is gone by the end of the week. Buildings are
 * not ground: their rubble stays until someone repairs them.
 *
 * Pure logic, no game objects: the map is a grid of tile ids, and each
 * scorched tile is remembered as a scar (where, what it was, and when).
 */

import type { TileChange } from './destruction';
import { DESTROYED_TILE, TILE_TOUGHNESS } from './destruction';
import { TILE, type TileId } from './tiles';

/** Days for scorched ground to be whole again: every scar heals within this many days. */
export const GROUND_HEAL_DAYS = 7;

/** A scorched tile: where it is, what it was before, and the day it was burnt. */
export interface Scar {
  x: number;
  y: number;
  from: TileId;
  day: number;
}

/** The scars a blast left: the tiles it scorched (walls turned to rubble are buildings, not ground). */
export function scarsFrom(changes: readonly TileChange[], day: number): Scar[] {
  return changes.filter((c) => c.to === TILE.SCORCHED).map(({ x, y, from }) => ({ x, y, from, day }));
}

/**
 * The day a scar heals: one to GROUND_HEAL_DAYS days after it was made,
 * spread over the tiles by where they are, so a patch heals a bit each day.
 */
export function healDay(scar: Scar): number {
  const h = Math.abs(Math.imul(scar.x, 73856093) ^ Math.imul(scar.y, 19349663));
  return scar.day + 1 + (h % GROUND_HEAL_DAYS);
}

/**
 * Scorched tiles nobody remembers (a game saved before ground healed):
 * remembered from today, as whatever the map had there to begin with, if
 * that was ground a blast scorches.
 */
export function unrememberedScars(grid: readonly (readonly TileId[])[], original: readonly (readonly TileId[])[], scars: readonly Scar[], day: number): Scar[] {
  const known = new Set(scars.map((s) => `${s.x},${s.y}`));
  const found: Scar[] = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] !== TILE.SCORCHED || known.has(`${x},${y}`)) continue;
      const from = original[y]?.[x];
      if (from !== undefined && TILE_TOUGHNESS[from] !== undefined && DESTROYED_TILE[from] === TILE.SCORCHED) found.push({ x, y, from, day });
    }
  }
  return found;
}

/**
 * The ground on `today`: every scar due grows back to what it was. A scar
 * whose tile is no longer scorched (built over since) is forgotten. A solid
 * tile (a tree, a fence) waits a day while `occupied` says someone stands
 * there, so nobody is shut in. Returns the new grid, the tiles that healed,
 * and the scars still healing.
 */
export function healGround(
  grid: readonly (readonly TileId[])[],
  scars: readonly Scar[],
  today: number,
  occupied: (x: number, y: number) => boolean,
  isSolid: (tile: TileId) => boolean,
): { grid: TileId[][]; healed: TileChange[]; scars: Scar[] } {
  const next = grid.map((row) => [...row]);
  const healed: TileChange[] = [];
  const left: Scar[] = [];
  for (const scar of scars) {
    if (next[scar.y]?.[scar.x] !== TILE.SCORCHED) continue;
    if (today < healDay(scar) || (isSolid(scar.from) && occupied(scar.x, scar.y))) {
      left.push(scar);
      continue;
    }
    next[scar.y][scar.x] = scar.from;
    healed.push({ x: scar.x, y: scar.y, from: TILE.SCORCHED, to: scar.from });
  }
  return { grid: next, healed, scars: left };
}
